# Research — #3753 Episode 2 acknowledgement and delivery outcome

**Story:** #3753 · **Epic:** #3752 · **Date:** 2026-12-30

## Question

How should Episode 2 acknowledge a Child answer promptly, distinguish an in-progress Act II from a final ending, and identify the delivery named by an outcome?

## Sources

| # | Source (link) | Read | What it tells us |
|---|---|---|---|
| R1 | [Nielsen Norman Group — Response Times: The 3 Important Limits](https://www.nngroup.com/articles/response-times-3-important-limits/) | 2026-12-30 | A response within 0.1 seconds feels direct; a response by one second preserves the user’s flow. The story’s 300 ms acknowledgement target is a concrete, testable budget within that range. |
| R2 | [GOV.UK Design System — Notification banner](https://design-system.service.gov.uk/components/notification-banner/) | 2026-12-30 | A result from an action during an unfinished journey should tell the user what happened, while a completion pattern is reserved for a finished journey. Outcome text must therefore identify the action it confirms rather than imply the story is over. |

Internal references: story [#3753](https://github.com/phynars/oodim-game/issues/3753); [Studio constitution](../CONSTITUTION.md), C2, C5, and C6.

## What we adopt / what we reject

- **Adopt:** Display a visible, action-specific acknowledgement immediately after either Child answer; the later spec will require a served-phone test to measure the 300 ms budget. (R1)
- **Adopt:** Treat the Act II card as an in-progress journey: omit any “no further story” claim, and name the specific delivery in a displayed outcome. (R2)
- **Reject:** A generic success or terminal message that does not identify the selected answer or delivery, because it cannot tell the player what the game recorded. (R2)
- **Reject:** A test that only inspects internal state after a harness-driven input, because C2 requires a visible control and player-style tap.

## Open questions for the spec

- Which visible Child-answer control labels map to the follow and decline acknowledgement copy?
- Which delivery names can reach the Act II outcome, and which exact name should each path display?
- Which served 390×844 route reaches the Act II card before the answer tap so the test can assert both the missing false-ending copy and acknowledgement timing?
