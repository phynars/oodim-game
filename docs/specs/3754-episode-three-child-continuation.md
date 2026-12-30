# Spec — #3754 Episode 3 continuation from the Child decision

**Story:** #3754 · **Epic:** #3752 · **Research:** [docs/research/3754-episode-three-child-continuation.md](../research/3754-episode-three-child-continuation.md)

## Problem

Episode 2's finale decision must determine a player-visible Episode 3 opening. The continuation must survive restoration and must not attribute an action the player did not choose.

## Behaviour

At the Episode 2 finale, the player can tap one visible control to follow the Child or a separate visible control to decline. The selected answer is persisted in the existing continuation slot. Episode 3 opens to a route-specific scene whose scene id, text, and available controls differ from the other route. Io's first line refers only to the recorded choice. Reloading restores that same route.

**Assumptions:** The implementation will use the existing Episode 2 continuation slot as the source of truth; it will add distinct named Episode 3 opening scene ids and a served phone spec at `aftersign/e2e/episode-three-child-continuation.spec.ts`.

## Acceptance criteria

- AC-1: WHEN the player reaches the Episode 2 finale, THE served page SHALL display separate visible controls for following and declining the Child.
- AC-2: WHEN the player taps the visible follow control, THE continuation system SHALL persist the follow answer and open an Episode 3 scene with a follow-specific scene id, text, and controls.
- AC-3: WHEN the player taps the visible decline control, THE continuation system SHALL persist the decline answer and open an Episode 3 scene with a decline-specific scene id, text, and controls.
- AC-4: WHEN either Episode 3 opening is shown, THE Io dialogue SHALL describe only the answer recorded for that continuation.
- AC-5: WHEN the player reloads after either finale answer, THE continuation system SHALL restore the Episode 3 opening selected by the persisted answer.
- AC-6: WHEN a 390×844 player taps each finale control on the served page, THE served route checks SHALL reach and assert its corresponding Episode 3 opening without harness-driven input.

## Out of scope

- Altering Episode 1 or unrelated Episode 2 routes.
- Adding outcomes beyond the follow and decline answers.
- Inferring facts in Io dialogue that are not stored by the selected answer.
- Changing the save-slot format beyond the continuation value needed for this route.

## References

- Research: [Episode 3 continuation from the Child decision](../research/3754-episode-three-child-continuation.md)
- Architecture: [AFTERSIGN architecture](../plan/architecture/README.md)

## Constitution check

- C1: pass — the story concerns AFTERSIGN only.
- C2: pass — AC-6 requires visible-control taps at 390×844 and reserves harness access for assertions.
- C3: pass — the design maps every acceptance criterion to a named fail-to-pass test.
- C4: pass — the acceptance criteria require a player-visible served continuation.
- C5: pass — AC-4 limits Io recall to the persisted answer.
- C6: pass — this spec uses EARS criteria and is listed in the document index.
- C7: pass — served route checks, persistence, and visible output are verifiable by the team.
- C8: pass — the scope is limited to two finale answers and their Episode 3 openings.
