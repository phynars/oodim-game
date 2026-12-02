# Design — #3211 Shortcut answer Act II opening

**Story:** #3211 · **Spec:** [Shortcut answer Act II opening](../specs/3211-shortcut-answer-act-ii-opening.md) · **Architecture:** [AFTERSIGN at a glance](../plan/architecture/README.md#aftersign-at-a-glance)

## Components

`aftersign/src/episodeTwoActOneEnding.js` owns the continuation boundary. `renderEpisodeTwoActOneEnding` emits the visible continuation control; its callback persists an answer-specific Act II beat. `actTwoOpeningForStory` resolves an opening only when that beat matches `story.nikoShortcutAnswer`, and `renderEpisodeTwoActTwoOpening` renders the matching stable card and visible Child choices. The Playwright contract drives the route only through visible controls.

```mermaid
flowchart LR
  P[Player tap] --> E[renderEpisodeTwoActOneEnding]
  E --> B[answer-specific persisted Act II beat]
  B --> R[actTwoOpeningForStory]
  R --> O[renderEpisodeTwoActTwoOpening]
  O --> C[served Act II card and Child choices]
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant UI as Served page at 390x844
  participant M as main.js orchestration
  participant E as episodeTwoActOneEnding.js
  P->>UI: tap shortcut answer
  UI->>M: save nikoShortcutAnswer
  P->>UI: tap Continue to Act II
  M->>E: set matching Act II beat
  E-->>UI: render matching opening card
  UI-->>P: show only selected-answer copy and Child choices
```

## Data

The durable inputs described by the implementation plan are `state.story.nikoShortcutAnswer` and `state.scene.beat`. The planned continuation maps `take` to `episode-two-act-two-take-opening` and `refuse` to `episode-two-act-two-refuse-opening`; this documentation-only change does not independently verify the runtime resolver. `unaddressedChildAnswer` remains outside this story's continuation boundary.

## Test map

| AC | Test file | Test name | Fails on main because |
|---|---|---|---|
| AC-1 | `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` | `shows and taps Continue to Act II from the Act I ending card at 390x844` | The contract fails if the visible end-card control is absent. |
| AC-2 | `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` | `opens the take Act II card from the visible continuation control` | The contract fails if the saved take answer cannot reach its matching card through a visible tap. |
| AC-3 | `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` | `opens the refuse Act II card from the visible continuation control` | The contract fails if the saved refuse answer cannot reach its matching card through a visible tap. |
| AC-4 | `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` | paired `opens the take/refuse Act II card from the visible continuation control` cases | The paired cases locate different answer-specific card ids; they fail if a branch renders the other card. |
| AC-5 | `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` | paired `opens the take/refuse Act II card from the visible continuation control` cases | The paired visible-tap cases are the contract that reaches both opening cards; reload restoration is separately covered by `restores each selected Act II opening after reload (take/refuse)`. |

## Risks

- Rendering an opening based only on `nikoShortcutAnswer` would allow a stale Act I beat to show Act II content. The resolver therefore requires the answer-specific Act II beat too.
- Replacing the end-card host on every frame can detach a just-rendered Act II card. The renderer keeps an existing card when its opening id and Child state match.
- The contract must use visible controls and a 390×844 touch viewport; state may be asserted but must not select a branch.
