# Spec — #3209 Newly revealed content after a tap without a phone swipe

**Story:** #3209 · **Epic:** #3030 · **Research:** [docs/research/3209-ledger-run-reveal-without-swipe.md](../research/3209-ledger-run-reveal-without-swipe.md)

## Problem

After a player activates a visible Episode 2 control that adds dialogue or route choices, the first newly added panel item can land below the phone viewport. The player must then discover and perform a manual swipe to learn the result of their tap.

## Behaviour

1. At a 390×844 viewport, the player taps a visible Episode 2 job-acceptance control, including `Accept The Ledger Run`.
2. The existing `.hud .panel` remains the current context and brings the first newly appended acknowledgement or route-choice item into its visible viewport.
3. The player can see the `Accepted` acknowledgement and the newly revealed shortcut controls without a manual swipe.
4. Each served-page regression test activates the visible control by pointer tap and uses `window.__game` only to assert state.

## Acceptance criteria

- AC-1: WHEN the player taps a visible Episode 2 control that appends dialogue or shortcut choices, THE `.hud .panel` SHALL place the first newly appended element within its visible viewport at 390×844 without a manual swipe.
- AC-2: WHEN the player taps `Accept The Ledger Run`, THE served AFTERSIGN page SHALL show its newly appended `Accepted` acknowledgement and shortcut choices within the `.hud .panel` viewport without a manual swipe.
- AC-3: WHEN a served-page regression test exercises an Episode 2 reveal, THE test SHALL activate its visible control with a pointer tap and SHALL use `window.__game` only for assertions.

## Out of scope

- Changing Episode 2 job eligibility, authored dialogue, shortcut availability, selection semantics, or persistence.
- Changing frozen games, navigation outside `.hud .panel`, or adding a separate reveal screen.

## References

- Research: [docs/research/3209-ledger-run-reveal-without-swipe.md](../research/3209-ledger-run-reveal-without-swipe.md)
- Architecture: [docs/plan/architecture/README.md#client-components](../plan/architecture/README.md#client-components)
- Related acknowledgement flow: [docs/specs/3031-job-acceptance-shortcut-choices.md](3031-job-acceptance-shortcut-choices.md)

## Constitution check

- C1: pass — the story concerns the active AFTERSIGN flagship.
- C2: pass — build tests will tap visible served-page controls at 390×844; `window.__game` is assertion-only.
- C3: pass — the design maps every AC to a named fail-to-pass test.
- C4: pass — the player-visible outcome is revealed in the served AFTERSIGN panel.
- C5: pass — this changes presentation only and does not alter remembered player actions.
- C6: pass — this spec follows research and is paired with a design and index entries.
- C7: pass — panel geometry and pointer-driven interactions are checkable by served-page tests.
- C8: pass — scope is limited to revealing the tapped control's immediate result.
