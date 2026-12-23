# Spec — #3602 specification for #3596 Shortcut answer decides the Act II start

**Stage:** #3602 specification · **Story:** #3596 · **Epic:** #3596 · **Research:** [Shortcut answer decides the Act II start](../research/3596-shortcut-answer-act-ii-start.md)

## Problem

A shortcut answer can be retained in saved story state without giving the player a legible consequence when Act II begins. The Act II start must visibly distinguish the selected answer without claiming that the player chose the other route.

## Behaviour

On the served 390×844 page, a player completes the Act I route and taps the visible `Continue to Act II` control. A saved `take` answer opens the quiet-door start; a saved `refuse` answer opens the long-way start. Each start identifies only the answer that selected it. Reloading the same player slot restores the selected Act II start.

## Acceptance criteria

- AC-1: WHEN the Episode 2 Act I ending card is shown at 390×844, THE served page SHALL show one visible `Continue to Act II` button.
- AC-2: WHEN a player with saved shortcut answer `take` taps `Continue to Act II` through visible controls at 390×844, THE served page SHALL show the `episode-two-act-two-take-opening` card with copy containing `Niko's shortcut bought you one quiet door`.
- AC-3: WHEN a player with saved shortcut answer `refuse` taps `Continue to Act II` through visible controls at 390×844, THE served page SHALL show the `episode-two-act-two-refuse-opening` card with copy containing `The long way is still under your shoes`.
- AC-4: WHEN either answer-specific Act II start is shown, THE served page SHALL identify only the shortcut answer that selected that start and SHALL NOT show the other answer's opening copy.
- AC-5: WHEN a player reloads after reaching an answer-specific Act II start, THE served page SHALL restore the Act II start selected by the saved `story.nikoShortcutAnswer`.

## Out of scope

- Changing the shortcut question, its answer labels, or the Episode 2 Act I job resolution.
- Adding a third shortcut outcome or altering the Unaddressed Child's later choices.
- Changing unrelated Episode 1, Act III, or frozen-game flows.

## References

- Research: [Shortcut answer decides the Act II start](../research/3596-shortcut-answer-act-ii-start.md)
- Architecture: [AFTERSIGN at a glance](../plan/architecture/README.md#aftersign-at-a-glance)
- Existing served contract: `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts`

## Constitution check

- C1: pass. The scope is the active AFTERSIGN flagship.
- C2: pass. The documented acceptance route uses visible served controls at 390×844; state is asserted only after the player tap.
- C3: pass. The design maps every acceptance criterion to a named test that exercises the served route.
- C4: pass. The specified output is a player-visible Act II card and its copy.
- C5: pass. Each opening names only the shortcut answer saved for that player.
- C6: pass. This spec follows the cited research and states its acceptance criteria in EARS form.
- C7: pass. Playwright can check every outcome using the served page and authoritative saved state.
- C8: pass. The story is limited to the existing two answer-specific starts and their restoration.
