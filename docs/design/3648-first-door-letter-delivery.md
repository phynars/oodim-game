# Design — #3648 First-door letter delivery

**Story:** #3648 · **Spec:** [First-door letter delivery](../specs/3648-first-door-letter-delivery.md) · **Architecture:** [AFTERSIGN at a glance](../plan/architecture/README.md#aftersign-at-a-glance)

## Components

The work extends the code that already owns the first-door state. It adds no parallel controller or choice fact.

- `aftersign/src/episodeTwoActOneEnding.js`: `renderEpisodeTwoNextBeat` replaces its terminal `read-name` / `pocket-unread` branch with the Act III continuation and delivery scene. A frozen `ACT_THREE_DELIVERY` table, keyed by the `FIRST_DOOR_STEPS` values `read-name` and `pocket-unread`, holds the recipient, scene ID, control label, and reaction. The function receives the new progress fields through its existing state argument plus two callbacks, `onEnterActThree` and `onDeliverLetter`.
- `aftersign/orchestrators/dialogue/line-orchestrator.js`: adds the two handlers through `persistActTwoTransition`, the same snapshot/mutate/restore/isCurrent pattern `onFirstDoorStep` uses. `onReplayActTwo` also clears the two new fields.
- `aftersign/src/runtime/persistence.js`: writes the two fields with the conditional-spread pattern used for `episodeTwoFirstDoorStep`.
- `aftersign/main.js`: the restore next to `episodeTwoFirstDoorStep` validates the fields, keeping the scene ID only if it matches the restored step. `aftersign/orchestrators/persistence-orchestrator.js`, which nulls `episodeTwoFirstDoorStep` on a fresh start, nulls them too.

```mermaid
flowchart LR
  P[Player] --> C[Corridor letter choice<br/>onFirstDoorStep]
  C --> F[story.episodeTwoFirstDoorStep]
  F --> R[renderEpisodeTwoNextBeat<br/>ACT_THREE_DELIVERY row]
  R --> E[Carry the letter into Act III<br/>onEnterActThree]
  E --> D[Recipient scene + delivery control<br/>onDeliverLetter]
  D --> S[persistence.js authoritative save]
  S --> M[main.js restore]
  M --> R
  T[Served 390x844 playtest spec] --> C
  T --> E
  T --> D
  T -. asserts .-> S
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant UI as renderEpisodeTwoNextBeat
  participant L as line-orchestrator
  participant S as Authoritative save

  P->>UI: tap "Read the name on the letter" / "Pocket it unread"
  UI->>L: onFirstDoorStep(step) (existing)
  L->>S: persist episodeTwoFirstDoorStep
  UI-->>P: letter response + "Carry the letter into Act III"
  P->>UI: tap continuation
  UI->>L: onEnterActThree()
  L->>S: persist episodeTwoActThreeEntered = true
  UI-->>P: recipient scene for the stored step (data-act-three-scene-id)
  P->>UI: tap branch delivery control
  UI->>L: onDeliverLetter()
  L->>S: persist episodeTwoLetterDeliveredSceneId = ACT_THREE_DELIVERY[step].sceneId
  UI-->>P: tabled reaction line
  S-->>UI: reload restores step, entered, matching scene ID
```

## Data

| Field (`story.*`) | Owner | Values | Written when | Restore rule |
|---|---|---|---|---|
| `episodeTwoFirstDoorStep` | existing (#3587) | `FIRST_DOOR_STEPS`: `through`, `read-name`, `pocket-unread` | letter choice (unchanged) | unchanged `isFirstDoorStep` whitelist |
| `episodeTwoActThreeEntered` | new | `true` only | continuation tapped; only if step is `read-name` or `pocket-unread` | kept only when step is `read-name` / `pocket-unread` |
| `episodeTwoLetterDeliveredSceneId` | new | `episode-two-act-three-read-name-delivery`, `episode-two-act-three-pocket-unread-delivery` | delivery tapped; only if entered | kept only if it equals `ACT_THREE_DELIVERY[step].sceneId` and entered is true |

The first-door choice is never copied. The delivered scene ID derives from it, and the restore check ties the two together. Recipient text and reaction come only from the `ACT_THREE_DELIVERY` row for the stored step.

## Test map

| AC | Test file | Test name | Fails on main because |
|---|---|---|---|
| AC-1 | `aftersign/e2e/first-door-letter-delivery.playtest.spec.ts` | `shows Carry the letter into Act III after each letter choice` | main renders the terminal "End of available Episode 2" card after `read-name` / `pocket-unread`. |
| AC-2 | `aftersign/e2e/first-door-letter-delivery.playtest.spec.ts` | `renders the branch recipient, control label, and scene ID for read-name and pocket-unread` | main has no Act III scene or `data-act-three-scene-id`. |
| AC-3 | `aftersign/e2e/first-door-letter-delivery.playtest.spec.ts` | `saves entered and delivered scene ID after tapping delivery` | `persistence.js` writes neither new field. |
| AC-4 | `aftersign/e2e/first-door-letter-delivery.playtest.spec.ts` | `restores the delivered scene in a fresh context and drops a mismatched scene ID` | `main.js` restores neither new field. |
| AC-5 | `aftersign/e2e/first-door-letter-delivery.playtest.spec.ts` | `renders only the tabled reaction line for the chosen branch` | main renders no recipient reaction. |
| AC-6 | `aftersign/e2e/first-door-letter-delivery.playtest.spec.ts` | `reaches delivery on both branches by taps on visible controls at 390x844` | main has no route past the letter choice. |

## Risks

- A forked choice fact would drift from `episodeTwoFirstDoorStep`, so the design stores only progress plus a derived scene ID that is validated against the step.
- Recipient copy could create a false memory. Reactions are fixed per row and restate only the read/unread fact the player chose.
- `renderEpisodeTwoNextBeat` caches by `data-first-door-step`. The cache key must also include entered/delivered state, or the card will not rebuild after a tap. This is the same class of bug the #3055 state gate fixed for the Act I card.
- Replay and fresh start must clear the new fields. Otherwise a rewound player would restore into a delivered scene they no longer reached.
