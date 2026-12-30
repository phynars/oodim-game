# Spec — #3753 Episode 2 acknowledgement and delivery outcome

**Story:** #3753 · **Epic:** #3752 · **Research:** [docs/research/3753-episode-two-acknowledgement.md](../research/3753-episode-two-acknowledgement.md)

## Problem

After the player answers the Unaddressed Child in Episode 2, the served story must acknowledge that specific answer promptly without falsely presenting the Act II card as the end of the story. The outcome must also name the delivery it confirms, so the player can connect the result to their visible action.

## Behaviour

On the served 390×844 AFTERSIGN page, a player reaches the Act II question and taps a visible Child-answer control. Within 300 ms, the panel displays an acknowledgement that identifies the selected answer. The Act II outcome names the delivery that was completed and does not claim that no further story remains; it instead offers the next story beat.

## Acceptance criteria

- AC-1: WHEN the player taps either visible Unaddressed Child answer on the served 390×844 page, THE Episode 2 panel SHALL display an acknowledgement identifying the selected answer within 300 ms.
- AC-2: WHEN the player reaches an Episode 2 Act II outcome after a visible Child-answer tap, THE outcome SHALL name the delivery it confirms.
- AC-3: WHILE the player is viewing an Episode 2 Act II outcome before the next story beat, THE served panel SHALL NOT claim that no further story remains and SHALL expose a visible continuation control.

## Out of scope

- Changing Episode 2 route logic, delivery persistence, or save schemas.
- Changing the player’s available Child-answer controls or their routing consequences.
- Building the implementation or its tests; those follow this spec and design.

## References

- Research: [docs/research/3753-episode-two-acknowledgement.md](../research/3753-episode-two-acknowledgement.md)
- Architecture: [docs/plan/architecture/README.md#how-a-change-reaches-the-player-top-down](../plan/architecture/README.md#how-a-change-reaches-the-player-top-down)

## Constitution check

- C1: pass — the scope is confined to the active AFTERSIGN flagship.
- C2: pass — implementation acceptance will tap visible Child-answer controls on a served 390×844 page; state surfaces remain assertions only.
- C3: n/a — this docs-only planning stage maps each AC to a proposed test; the build stage must write each test, demonstrate it fails on main, then make it pass.
- C4: pass — the specified outcome and acknowledgement are served, player-visible panel content.
- C5: pass — the acknowledgement identifies the answer and the outcome identifies the delivery actually recorded.
- C6: pass — this EARS spec and its companion design follow the documents-first sequence and are indexed.
- C7: pass — the acknowledgement budget, visible copy, and continuation control are checkable by repo tests and the served page.
- C8: pass — the scope is limited to acknowledgement, truthful in-progress framing, and delivery identification.
