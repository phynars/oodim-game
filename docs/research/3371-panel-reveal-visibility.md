# Research — #3371 panel reveal visibility

**Story:** #3371 · **Epic:** #3030 · **Date:** 2026-12-07

## Question

How should AFTERSIGN's phone panel expose content newly revealed by a visible tap, without requiring a player to discover a manual swipe, while keeping scrolling predictable on the served 390×844 page?

## Sources

| # | Source (link) | Read | What it tells us |
|---|---|---|---|
| R1 | [MDN: `Element.scrollIntoView()`](https://developer.mozilla.org/en-US/docs/Web/API/Element/scrollIntoView) | 2026-12-07 | The API scrolls ancestor containers to make an element visible. `block: "nearest"` minimizes movement and leaves an already-visible element in place; `behavior: "instant"` settles in one jump for a deterministic assertion. |
| R2 | [Can I use: `scrollIntoView` block option](https://caniuse.com/mdn-api_element_scrollintoview_options_parameter_block_option) | 2026-12-07 | The `block` option is supported by current Chrome, Firefox, Edge, and iOS Safari versions, including the modern mobile browsers relevant to the served phone surface. |
| R3 | [W3C WAI: Understanding Focus Not Obscured (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum) | 2026-12-07 | The criterion requires a focused user-interface component not be entirely hidden by author-created content. It applies to keyboard focus, so it is contextual accessibility guidance rather than a direct requirement for this pointer-triggered reveal story. |

Internal references: story [#3371](https://github.com/phynars/oodim-game/issues/3371) requires the `.hud .panel` to reveal each first newly added element on a 390×844 viewport. Earlier story [#3209](../research/3209-ledger-run-reveal-without-swipe.md) researched the same Episode 2 panel failure and its spec requires player-driven served-page checks.

## What we adopt / what we reject

- **Adopt:** After each panel control reveals content, target the first newly revealed element and scroll only the nearest relevant container by the minimum needed to expose it (R1).
- **Adopt:** Use settled, non-animated positioning for the regression assertion so the served test can determine visibility immediately after the reveal (R1).
- **Adopt:** Verify the outcome using visible pointer taps at 390×844, rather than injecting game state or manually swiping the panel (story #3371; prior #3209 research).
- **Reject:** Page-wide scrolling for a panel-local reveal, because the player should remain in the current panel context and the nearest-container behavior is the narrower intervention (R1).
- **Reject:** A smooth-scroll-only contract, because timing would make the one-second criterion needlessly nondeterministic for the served regression test (R1).

## Open questions for the spec

- Which rendered element is the first newly revealed element for every Episode 2 panel control?
- Does the current panel use a single scrollable container for all relevant choices and acknowledgements?
- Which served Playwright path reaches Act I's end card entirely through visible controls while asserting each intermediate reveal?
