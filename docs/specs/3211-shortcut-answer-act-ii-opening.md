# Spec — #3211 Shortcut answer Act II opening

**Story:** #3211 · **Epic:** #3030 · **Research:** [Shortcut answer Act II opening](../research/3211-shortcut-answer-act-ii-opening.md)

## Problem

A player needs a visible, tappable continuation from the Episode 2 Act I end card into an Act II opening that makes their saved shortcut answer legible. The two openings must not imply an answer the player did not choose.

## Behaviour

After completing Episode 2 Act I, the served 390×844 page shows `Continue to Act II`. Tapping it opens a stable Act II card. A saved `take` answer opens the quiet-door arrival; a saved `refuse` answer opens the long-way arrival. Each card identifies only its own answer in its visible copy and provides the Unaddressed Child's visible choices.

## Acceptance criteria

- AC-1: WHEN the Episode 2 Act I ending card is shown at 390×844, THE served page SHALL show one visible `Continue to Act II` button.
- AC-2: WHEN a player with saved shortcut answer `take` taps `Continue to Act II` through visible controls at 390×844, THE served page SHALL show the `episode-two-act-two-take-opening` card with copy containing `Niko's shortcut bought you one quiet door`.
- AC-3: WHEN a player with saved shortcut answer `refuse` taps `Continue to Act II` through visible controls at 390×844, THE served page SHALL show the `episode-two-act-two-refuse-opening` card with copy containing `The long way is still under your shoes`.
- AC-4: WHEN either Act II opening is shown, THE served page SHALL identify only the shortcut answer that selected that opening and SHALL NOT show copy from the other answer's opening.
- AC-5: WHEN the served 390×844 Playwright contract taps visible controls from boot through each shortcut answer and continuation, THE contract SHALL reach both distinct Act II opening cards and pass in CI.

## Out of scope

- Changing the shortcut question, its answer labels, or the Episode 2 Act I job resolution.
- Adding an unchosen-route recap to either initial Act II opening.
- Changing the Unaddressed Child's answer persistence or later completion card.

## References

- Research: [Shortcut answer Act II opening](../research/3211-shortcut-answer-act-ii-opening.md)
- Architecture: [AFTERSIGN at a glance](../plan/architecture/README.md#aftersign-at-a-glance)
- Existing served contract: `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts`

## Constitution check

- C1: pass. The change concerns the active AFTERSIGN flagship route.
- C2: pass. The player reaches both openings by tapping visible controls at 390×844.
- C3: pass. The design maps every acceptance criterion to the existing served contract.
- C4: pass. The outcomes are visible controls, scene identifiers, and narrative copy.
- C5: pass. Each opening states only the shortcut answer stored for that player.
- C6: pass. This specification follows the research and supplies EARS acceptance criteria.
- C7: pass. The named Playwright contract exercises both branches on the served page.
- C8: pass. The scope is limited to the Act I end-card-to-Act II handoff.
