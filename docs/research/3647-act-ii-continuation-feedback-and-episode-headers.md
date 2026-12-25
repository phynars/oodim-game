# Research — #3647 Act II continuation feedback and episode headers

**Story:** #3647 · **Epic:** #3646 · **Date:** 2026-12-25

## Question

How should the served phone experience acknowledge a tap on “Continue to Act II” before the next scene appears, while making Act headers unambiguous between episodes?

## Sources

| # | Source (link) | Read | What it tells us |
|---|---|---|---|
| R1 | [Nielsen Norman Group, Response Times: The 3 Important Limits](https://www.nngroup.com/articles/response-times-3-important-limits/) | 2026-12-25 | A response within 0.1 seconds feels instantaneous; feedback becomes important when response cannot be immediate. The story’s 300 ms bound should therefore visibly acknowledge the tap before scene work completes. |
| R2 | [Nielsen Norman Group, Visibility of System Status](https://www.nngroup.com/articles/visibility-system-status/) | 2026-12-25 | A button color change or progress indicator can confirm that an interaction registered and reduce repeated taps. Clear status communication gives people control. |

Internal references: story [#3647](https://github.com/phynars/oodim-game/issues/3647) requires a visible pressed or loading state within 300 ms at a 390×844 viewport, episode-qualified Act headers, and a served tap-driven regression that observes feedback before Act II appears.

## What we adopt / what we reject

- **Adopt:** Give the visible “Continue to Act II” control an immediate pressed or loading state, then transition only after that state can be observed. (R1, R2)
- **Adopt:** Put the episode in every Act-naming header so “Bell Archive” in Episode 1 and Act II in Episode 2 are distinguishable at a glance. (R2)
- **Reject:** A state change observable only through `window.__game`; it does not acknowledge the player’s visible tap. (Story #3647)
- **Reject:** Testing the transition alone; the build’s served 390×844 test must tap the visible control and observe feedback before the Act II scene. (Story #3647)

## Open questions for the spec

- What exact pressed/loading copy and visual treatment best fits the existing continuation control?
- Which headers currently name an Act, and what exact episode-qualified text will preserve the story’s voice?
- What stable visual selector will let the served spec distinguish feedback from the completed Act II scene?
