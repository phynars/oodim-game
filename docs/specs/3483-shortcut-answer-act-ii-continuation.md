# Spec — #3483 Shortcut-answer Act II continuation

**Story:** #3483 · **Epic:** #3030 · **Documentation stage:** #3486 · **Research:** [Shortcut-answer Act II continuation](../research/3483-shortcut-answer-act-ii-continuation.md)

## Problem

After the player answers Niko's shortcut, the Act I ending must carry that durable answer into a distinct Act II opening that remains truthful after reload. The transition must be reachable from the rendered ending-card control rather than from a harness mutation.

## Behaviour

A player who has reached the Act I ending and has a stored `take` or `refuse` shortcut answer taps the visible **Continue to Act II** control. The page persists the matching Act II beat before rendering the matching opening. On reload, that persisted beat renders the same opening rather than returning the player to the Act I ending card.

## Acceptance criteria

- AC-1: WHEN a player with a stored `take` or `refuse` Niko shortcut answer taps the visible "Continue to Act II" control, THE AFTERSIGN page SHALL set and persist the Act II opening beat mapped from that answer before rendering the opening.
- AC-2: WHEN the page restores a persisted Act II opening beat for a stored Niko shortcut answer, THE AFTERSIGN page SHALL render that answer's Act II opening instead of the Act I ending card.
- AC-3: WHILE an Act II opening is rendered, THE AFTERSIGN page SHALL preserve the player's stored Niko shortcut answer as the fact that selected the opening.

## Out of scope

- Changing Act II opening copy, controls, or branch definitions.
- Changing save transport, restore migration, or the `window.__game` assertion contract.
- Implementing the player-visible Playwright tests or runtime behavior described here; those belong to the story's tests and build stages.

## References

- Research: [Shortcut-answer Act II continuation](../research/3483-shortcut-answer-act-ii-continuation.md)
- Architecture: [AFTERSIGN at a glance](../plan/architecture/README.md#aftersign-at-a-glance)
- Runtime transition owner: [`aftersign/main.js`](../../aftersign/main.js) (`advanceToActTwoOpening`)
- Act II orchestration owner: [`aftersign/src/episodeTwoActOneOrchestrator.js`](../../aftersign/src/episodeTwoActOneOrchestrator.js)

## Constitution check

- C1: pass — this specifies the active AFTERSIGN flagship.
- C2: pass — AC-1 requires a tap on the visible rendered "Continue to Act II" control; state inspection is assertion-only.
- C3: pass — the design maps every AC to a named future test that must fail before build work.
- C4: pass — the specified outcome is rendered on the served AFTERSIGN page.
- C5: pass — the opening is selected only from the stored shortcut answer the player made.
- C6: pass — this spec follows research and is paired with a design and index entries.
- C7: pass — all outcomes can be checked by served-page Playwright tests and durable restore assertions.
- C8: pass — scope is limited to the existing answer-to-opening transition and restoration path.
