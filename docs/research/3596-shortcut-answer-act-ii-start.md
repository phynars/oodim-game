# Research — #3596 Shortcut answer decides the Act II start

**Story:** #3596 · **Epic:** #3596 · **Date:** 2026-12-21

## Question

How should an Act I shortcut answer persist into Act II so the player can recognize that their answer decided where the continuation begins, rather than encountering an unexplained or interchangeable opening?

## Sources

| # | Source (link) | Read | What it tells us |
|---|---|---|---|
| R1 | [ink — inkle's narrative scripting language](https://www.inklestudios.com/ink/) | 2026-12-21 | ink supports branching narrative, a play-and-test editor, and a view that reloads choices already made; the story should preserve the shortcut choice as a testable branch input across the Act I/II boundary. |
| R2 | [Twine Reference: Introduction](https://twinery.org/reference/en/) | 2026-12-21 | Twine identifies branching narratives as a core use and says its interface visualizes narrative flow through branches; the opening should expose a distinct branch outcome rather than conceal the choice in undifferentiated state. |

Internal references: [Studio constitution](../CONSTITUTION.md) C5 requires dialogue and ending text to describe only actions the player actually performed; C6 requires this research to precede specification.

## What we adopt / what we reject

- **Adopt:** Give each shortcut answer a distinguishable, player-visible Act II opening state, so its consequence is observable in play rather than only encoded in saved data. (R2)
- **Adopt:** Preserve the answer as a testable branch input across the continuation boundary. (R1)
- **Reject:** A single shared Act II start with only hidden state differing, because it does not make the shortcut answer's branch outcome observable to the player. (R2)
- **Reject:** Retrospective narration that attributes an answer the player did not select, because it conflicts with Constitution C5.

## Open questions for the spec

- Which visible Act II location or encounter distinguishes each shortcut answer without creating an additional branch that cannot converge?
- What exact prior shortcut-control labels must the opening text echo to make the cause legible without falsely summarizing the player's action?
- Which served-phone, pointer-driven replay tests establish each answer's Act II opening and verify that reload preserves it?
