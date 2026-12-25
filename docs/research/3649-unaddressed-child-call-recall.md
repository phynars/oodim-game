# Research — #3649 Unaddressed Child call and Episode 2 recall

**Story:** #3649 · **Epic:** #3646 · **Date:** 2026-12-25

## Question

How should the Unaddressed Child's follow-or-decline choice be presented and recalled so the player can understand its consequence without the dialogue asserting facts absent from stored state?

## Sources

| # | Source (link) | Read | What it tells us |
|---|---|---|---|
| R1 | [Cardona-Rivera & Young, *Foreseeing Meaningful Choices*](https://doi.org/10.1609/aiide.v10i1.12716) | 2026-12-25 | The DOI record identifies this as work on meaningful choices. The full paper was not readable in this research pass, so no specific finding is relied on here. |
| R2 | [Iten, Steinemann & Opwis, *Choosing to Help Monsters*](https://dl.acm.org/doi/10.1145/3173574.3173915) | 2026-12-25 | The publisher record identifies this as research on meaningful choices in narrative-rich games. The full paper was not readable in this research pass, so no specific finding is relied on here. |

Internal reference: [story #3649](https://github.com/phynars/oodim-game/issues/3649) requires visible follow and decline controls, durable recall on the Episode 2 end card, and dialogue bounded by stored facts.

## What we adopt / what we reject

- **Adopt:** Specify explicit, named responses and retain the selected response for end-card recall, because story #3649 requires a stored answer.
- **Adopt:** Derive the Child's later line and the end-card statement only from recorded choice and delivery state, because story #3649 bounds the line to stored facts.
- **Reject:** A single generic acknowledgement for both responses, because the spec must account for the story's distinct follow and decline controls.
- **Reject:** Dialogue that infers an unrecorded motive or outcome, because story #3649 requires dialogue to reference stored facts only.

The two external records are topic references only: their full texts were not readable during this pass, and this document makes no claim that their findings support these decisions.

## Open questions for the spec

- Which Act III scene establishes the call, and what exact labels make follow and decline unambiguous on a phone viewport?
- What stored-state value represents each response, and how does a pre-choice or interrupted session render safely?
- What exact end-card wording joins first-door choice, follow answer, and delivery outcome without implying an unrecorded causal relationship?
