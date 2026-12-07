# Spec — #3371 Panel reveal visibility

**Story:** #3371 · **Epic:** #3030 · **Research:** [docs/research/3371-panel-reveal-visibility.md](../research/3371-panel-reveal-visibility.md)

## Problem

At a 390×844 phone viewport, a visible tap can append its acknowledgement or next choices below the `.hud .panel` viewport. The player must discover a manual swipe to learn what their tap changed.

## Behaviour

1. The player taps a visible control in `.hud .panel`.
2. If the tap reveals panel content, the panel identifies the first newly revealed element.
3. The existing panel scroller brings that element fully into view without moving the player to another screen.
4. The served phone regression path reaches the Act I end card through visible controls and asserts every reveal without manually swiping.

## Acceptance criteria

- AC-1: WHEN a player taps `Accept The Ledger Run` at 390×844, THE `.hud .panel` SHALL show the `Accepted` text and shortcut choice buttons fully within its visible viewport without a manual swipe.
- AC-2: WHEN a player taps any `.hud .panel` control that reveals content at 390×844, THE panel SHALL bring the first newly revealed element fully into view within one second.
- AC-3: WHEN the served 390×844 Playwright spec drives boot to the Episode 2 Act I end card, THE test SHALL use visible controls only and SHALL assert after each reveal tap that the newly revealed element is within the viewport.

## Out of scope

- Changing Episode 2 choice eligibility, authored copy, persistence, or scene progression.
- Page-wide scrolling, manual swipe automation, and changes outside `.hud .panel`.

## References

- Research: [docs/research/3371-panel-reveal-visibility.md](../research/3371-panel-reveal-visibility.md)
- Architecture: [docs/plan/architecture/README.md#client-components](../plan/architecture/README.md#client-components)
- Related prior design: [docs/design/3209-ledger-run-reveal-without-swipe.md](3209-ledger-run-reveal-without-swipe.md)

## Constitution check

- C1: pass — the work concerns the active AFTERSIGN flagship.
- C2: pass — build coverage will use visible controls at 390×844, with `window.__game` reserved for assertions.
- C3: pass — the design maps every acceptance criterion to a named fail-to-pass test.
- C4: pass — the outcome is visible in the served AFTERSIGN panel.
- C5: pass — this presentation-only change does not alter player facts or recalled copy.
- C6: pass — this spec follows the research and has a paired design and index entries.
- C7: pass — the outcome is checkable in the served Playwright harness.
- C8: pass — scope is limited to panel-local reveal visibility.
