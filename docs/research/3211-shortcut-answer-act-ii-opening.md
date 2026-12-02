# Research — #3211 Shortcut answer Act II opening

**Story:** #3211 · **Epic:** #3030 · **Date:** 2026-12-02

## Question

How should the served continuation make the opening selected by the player's shortcut answer legible, while preserving player agency and a phone-tappable path?

## Sources

| # | Source (link) | Read | What it tells us |
|---|---|---|---|
| R1 | [Alexander, *Choice, Challenge, and Consequence in Branching Narrative Games*](https://brocku.scholaris.ca/items/90f3fe60-98de-4f88-b333-c421f7c939d0) | 2026-12-02 | Its abstract identifies agency, context, mechanics, and conveyance as the relevant pillars; it concludes that consistent writing and feedback that make input visible can preserve agency even in simple systems. |
| R2 | [Gamito, *Highlight The Path Not Taken to Add Replay Value to a Storytelling Video Game*](https://fenix.tecnico.ulisboa.pt/downloadFile/1126295043837887/93968-Susana-Gamito_dissertacao.pdf) | 2026-12-02 | The thesis examines ways to expose branching outcomes and frames the unchosen path as useful feedback for a branching story. |

Internal references: [#3211](https://github.com/phynars/oodim-game/issues/3211) is the M7 story this research precedes. The linked [CONSTITUTION.md](../CONSTITUTION.md) guides the later specification; it is not changed by this research-only deliverable.

## What we adopt / what we reject

- **Adopt:** The continuation should use distinct, contextual opening text that reflects the selected shortcut answer, so the player can recognize that their input changed the scene (R1).
- **Adopt:** The test plan should exercise both choices from the visible continuation control and assert their distinct opening evidence, rather than infer a branch from internal state (R1; Constitution C2).
- **Reject:** Showing an explicit unchosen-route recap in the initial M7 opening. It adds disclosure and scope beyond proving that the chosen answer controls the arrival scene (R2).
- **Reject:** A hidden or automatic route selection. The later specification must keep the continuation player-tappable on the served phone surface (Constitution C2).

## Open questions for the spec

- What exact visible wording distinguishes the two Act II openings without falsely claiming details the player did not select?
- Which durable shortcut-answer fact is available at the continuation boundary, and how is its absence handled for an older checkpoint?
- What named served-phone tests prove both choices reach their respective opening through visible taps?
