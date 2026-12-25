# Spec — #3648 First-door letter delivery

**Story:** #3648 · **Epic:** #3646 · **Research:** [First-door letter delivery](../research/3648-first-door-letter-delivery.md) · **Build issue:** #3648

## Problem

The first-door corridor already records the player's letter choice as `story.episodeTwoFirstDoorStep` (`read-name` or `pocket-unread`, whitelisted by `FIRST_DOOR_STEPS` in `aftersign/src/episodeTwoActOneEnding.js`). Today `renderEpisodeTwoNextBeat` ends there with the terminal "End of available Episode 2" card. The player needs a visible Act III continuation in which that recorded choice decides who receives the letter. The recipient must react only to facts the player established, and the completed delivery must survive a reload.

## Behaviour

After the letter choice, the corridor card shows a visible **Carry the letter into Act III** control in place of the terminal ending. Tapping it opens the Act III delivery scene for the recorded choice:

| `episodeTwoFirstDoorStep` | Recipient | Scene ID | Delivery control | Reaction after delivery |
|---|---|---|---|---|
| `read-name` | The Registry Clerk at the lamp window | `episode-two-act-three-read-name-delivery` | **Hand the clerk the letter you read** | Registry Clerk: "You read the name before you came. It's in your own hand, so I'll take it from you." |
| `pocket-unread` | The Unaddressed Child | `episode-two-act-three-pocket-unread-delivery` | **Give the Child the sealed letter** | Unaddressed Child: "You kept the seal unbroken. Then the name arrives before it's read." |

Each reaction restates a stored fact only: for `read-name`, that the player read the name, and the existing corridor copy says the name was written in their own hand. For `pocket-unread`, that the player kept the seal unbroken. Tapping the delivery control saves the delivery outcome authoritatively. A reload restores the same scene, reaction, and delivered state. Each branch is playable at 390×844 by tapping visible controls only.

## Answers to the research's open questions

- **Recipient per branch:** `read-name` → the Registry Clerk; `pocket-unread` → the Unaddressed Child (table above).
- **Labels:** continuation **Carry the letter into Act III**; delivery controls as in the table.
- **Outcome field and scene IDs:** the choice stays in the existing `story.episodeTwoFirstDoorStep`, with no new choice field. Two new durable fields record progress only. `story.episodeTwoActThreeEntered: true` is written when the continuation is tapped. `story.episodeTwoLetterDeliveredSceneId` is written when the delivery control is tapped, and must equal the scene ID derived from `episodeTwoFirstDoorStep`. Restore drops a value that mismatches.
- **Served spec:** `aftersign/e2e/first-door-letter-delivery.playtest.spec.ts` taps each full route at 390×844. It reads `window.__game` only to assert state, never to drive input.

## Acceptance criteria

- AC-1: WHEN the player has chosen `read-name` or `pocket-unread` in the first-door corridor, THE system SHALL show a visible **Carry the letter into Act III** control instead of the terminal "End of available Episode 2" card.
- AC-2: WHEN the player taps **Carry the letter into Act III**, THE system SHALL render the Act III scene whose recipient text, delivery control label, and `data-act-three-scene-id` match the table row for the stored `episodeTwoFirstDoorStep`.
- AC-3: WHEN the player taps the visible delivery control, THE system SHALL save `episodeTwoActThreeEntered: true` and `episodeTwoLetterDeliveredSceneId` equal to that branch's scene ID through the authoritative save, and roll both back if the save rejects.
- AC-4: WHEN the system restores a save with a delivered scene ID that matches `episodeTwoFirstDoorStep`, THE system SHALL render the same delivered scene and reaction. IF the stored scene ID does not match the stored first-door step, THEN THE system SHALL discard it.
- AC-5: IF a recipient reaction is rendered, THEN THE system SHALL render only that branch's tabled reaction line, naming no unrecorded motive, letter content, or the unselected choice.
- AC-6: WHEN a served 390×844 spec drives the `read-name` and `pocket-unread` branches from the first-door corridor to delivery by taps on visible controls only, THE spec SHALL pass in CI.

## Out of scope

- A second durable letter-choice field; `episodeTwoFirstDoorStep` remains the only owner of the choice.
- Authoring a motive, letter content, or recipient fact not recorded by the player.
- Changing Episode 1, the Unlit Door, Act II ending behaviour, or the `through` step.
- Implementing runtime code or tests in this docs stage; build story #3648 consumes this spec.

## References

- Research: [First-door letter delivery](../research/3648-first-door-letter-delivery.md)
- Architecture: [AFTERSIGN at a glance](../plan/architecture/README.md#aftersign-at-a-glance)
- Existing state: `aftersign/src/episodeTwoActOneEnding.js` (`FIRST_DOOR_STEPS`, `renderEpisodeTwoNextBeat`), `aftersign/src/runtime/persistence.js` (`episodeTwoFirstDoorStep` save), `aftersign/main.js` (restore), `aftersign/orchestrators/dialogue/line-orchestrator.js` (`onFirstDoorStep`, `onReplayActTwo`)

## Constitution check

- C1: pass — the specified work is AFTERSIGN-only.
- C2: pass — AC-6 requires taps on visible served controls at 390×844; state inspection is never input.
- C3: pass — the design maps every AC to a named test that must fail on main before implementation.
- C4: pass — docs-only stage. Build story #3648 consumes it and ships the delivery scene on the served AFTERSIGN page.
- C5: pass — AC-5 limits recipient reactions to the stored first-door step and delivery facts.
- C6: pass — this spec follows completed research, answers its open questions, and supplies EARS criteria for the design and build.
- C7: pass — routes, save restoration, and visible controls are checkable through repository tests and the served page.
- C8: pass — scope is the first-door delivery continuation; existing first-door state is reused, not forked.
