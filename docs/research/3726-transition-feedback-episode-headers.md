# Research — #3726 Transition feedback and episode headers

**Story:** #3726 · **Epic:** #3646 · **Date:** 2026-12-28

## Question

How should AFTERSIGN visibly acknowledge slow scene-transition taps without inviting repeated input, and how should its act headers distinguish Episode 1 from Episode 2?

## Sources

| # | Source (link) | Read | What it tells us |
|---|---|---|---|
| R1 | [Nielsen Norman Group, Response Times: The 3 Important Limits](https://www.nngroup.com/articles/response-times-3-important-limits/) | 2026-12-28 | A response within 0.1 seconds feels instantaneous; where a result cannot appear immediately, visible feedback communicates that the system is working. |
| R2 | [Nielsen Norman Group, Website Response Times](https://www.nngroup.com/articles/website-response-times/) | 2026-12-28 | Responsiveness supports users’ sense of control, and the article says its response-time limits remain applicable to web interfaces. |

Internal references: story [#3726](https://github.com/phynars/oodim-game/issues/3726) requires visible feedback within 300 ms after a player taps “Continue to Act II” or “Carry the name to the Bell Archive”, before the next scene renders. It also requires each Episode 1 and Episode 2 act screen to name its episode in its header.

## What we adopt / what we reject

- **Adopt:** Change the tapped transition control immediately to a visible pressed or loading state and prevent it from appearing ready for a second transition while scene work is pending. (R1, R2)
- **Adopt:** Use episode-qualified header copy on every act screen, so a player can distinguish the episode before reading the rest of the scene. (R2)
- **Reject:** Feedback observable only through test or runtime state; it does not acknowledge the player’s visible tap. (Story #3726)
- **Reject:** A transition test that checks only the destination scene; it would not prove that the control gave feedback before that scene rendered. (Story #3726)

## Open questions for the spec

- What exact pressed/loading copy and visual treatment preserves the current control’s size and narrative voice?
- Which rendered act-header variants need episode-qualified copy, including any continuation entry screen?
- Which served 390×844 test can tap each visible control and observe its feedback before the next scene renders?
