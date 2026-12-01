# Research — #3209 newly revealed content after a tap without a phone swipe

**Story:** #3209 · **Epic:** #3030 · **Date:** 2026-11-30

## Question

How should the Episode 2 panel reveal dialogue or shortcut choices after a player taps a visible control on a 390×844 phone viewport, without requiring a manual swipe to find the new content?

## Sources

| # | Source (link) | Read | What it tells us |
|---|---|---|---|
| R1 | [W3C WAI-ARIA Authoring Practices: Disclosure pattern](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) | 2026-11-30 | A disclosure pairs a control with content whose visibility changes. Its expanded/collapsed state must be communicated, so the reveal should be a direct consequence of activating the visible control rather than a gesture the player must discover. |
| R2 | [Nielsen Norman Group: Bottom Sheets—Definition and UX Guidelines](https://www.nngroup.com/articles/bottom-sheet/) | 2026-11-30 | Mobile progressive disclosure is suitable for contextual details and controls, but hidden information must become readily available in the current context; a separate page forces reorientation and working-memory burden. |
| R3 | [UXmatters: Designing for Progressive Disclosure](https://www.uxmatters.com/mt/archives/2020/05/designing-for-progressive-disclosure.php) | 2026-11-30 | Progressive disclosure should provide an easy tap or click path to more information, with deliberate decisions about what remains visible and what is revealed. |

Internal reference: story [#3209](https://github.com/phynars/oodim-game/issues/3209) defines the relevant panel as `.hud .panel` and requires the first appended element to be visible after each reveal tap at 390×844.

## What we adopt / what we reject

- **Adopt:** Each visible dialogue or choice control that appends content will move the panel scroller so its first newly appended element is in the viewport (R1, R3).
- **Adopt:** The panel remains the current context while it reveals the `Accepted` state and shortcut choices; the player should not be sent to a separate screen (R2).
- **Reject:** Manual swiping as the only way to discover content added by `Accept The Ledger Run`, because it leaves the result of a visible activation off-screen (R1, R3).
- **Reject:** Test-only or harness-driven reveal actions; the later build must tap visible controls on the served 390×844 page, as required by the story and Constitution C2.

## Open questions for the spec

- Which appended DOM element marks the start of each reveal, so the build test can assert that exact element is within the panel viewport?
- Should the scroller use smooth motion or an immediate position change, and how will the served Playwright spec wait for the settled position?
- Which Episode 2 Act I controls append dialogue or choices besides `Accept The Ledger Run`, so the implementation and test map cover every reveal path?
