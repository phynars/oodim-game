# Spec — #3371 Panel reveal visibility

**Story:** #3371 · **Epic:** #3030 · **Research:** [docs/research/3371-panel-reveal-visibility.md](../research/3371-panel-reveal-visibility.md)

## Problem

After a player taps a visible panel control, the content that control adds can land outside the phone-visible portion of the dialogue panel. The player must discover a manual swipe to see the result of their tap.

## Behaviour

1. At a 390×844 viewport, the player taps a visible AFTERSIGN panel control that reveals content.
2. The existing `.hud .panel` keeps the player in the same panel context and brings that tap's first newly revealed item into view with the minimum needed movement.
3. The player sees the revealed acknowledgement, dialogue, or choice without swiping.
4. Served-page regression coverage uses pointer taps on visible controls and reads `window.__game` only to assert outcomes.

## Acceptance criteria

- AC-1: WHEN a player taps a visible AFTERSIGN panel control that appends content, THE `.hud .panel` SHALL expose the first newly appended element in its viewport at 390×844 without a manual swipe.
- AC-2: WHEN a visible panel control reveals an acknowledgement and choices, THE served AFTERSIGN page SHALL expose the acknowledgement and the revealed choices in the `.hud .panel` viewport without a manual swipe.
- AC-3: WHEN a served-page regression test exercises a panel reveal, THE test SHALL activate the visible control with a pointer tap and SHALL use `window.__game` only for assertions.

## Out of scope

- Changing story eligibility, authored dialogue, choice semantics, save fields, persistence, or ending state.
- Changing frozen games, page-wide navigation, or adding a separate reveal screen.

## References

- Research: [docs/research/3371-panel-reveal-visibility.md](../research/3371-panel-reveal-visibility.md)
- Architecture: [docs/plan/architecture/README.md#client-components](../plan/architecture/README.md#client-components)
- Related prior scope: [docs/specs/3209-ledger-run-reveal-without-swipe.md](3209-ledger-run-reveal-without-swipe.md)

## Constitution check

- C1: pass — the story concerns the active AFTERSIGN flagship.
- C2: pass — build tests will use visible served-page pointer taps at 390×844; `window.__game` is assertion-only.
- C3: pass — the design assigns every acceptance criterion a named planned fail-to-pass test; the build stage must add that coverage.
- C4: pass — the player-visible outcome is exposed in the served AFTERSIGN panel.
- C5: pass — this presentation change does not alter the player action that memory records.
- C6: pass — this spec follows the research, has a paired design, and is indexed.
- C7: pass — served-page tests can check panel visibility and pointer-driven interaction through the repo.
- C8: pass — scope is restricted to the content immediately revealed by a tapped control.
