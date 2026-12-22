# Research — #3597 Unaddressed Child Act II recall

**Story:** #3597 · **Epic:** #3030 · **Date:** 2026-12-21

## Question

How should the Act II Unaddressed Child choice become a legible, truthful player-authored memory on the Act II end card and after restoring the same slot?

## Sources

| # | Source (link) | Read | What it tells us |
|---|---|---|---|
| R1 | [Foreseeing Meaningful Choices](https://doi.org/10.1609/aiide.v10i1.12716) | 2026-12-21 | A choice contributes to agency when it leads to meaningfully different content; the two visible answers therefore need distinguishable stored values and a later consequence the player can read. |
| R2 | [Interactive narratives reveal the personalizing effect of agency on episodic memory](https://pmc.ncbi.nlm.nih.gov/articles/PMC13402355/) | 2026-12-21 | In a choose-your-own-adventure study, fulfilled player choices personalized later narrative recall (recall became more idiosyncratic to each participant's path). The paper does not study end cards; echoing the actual selected answer on the end card is our design inference from that finding, not a result it reports. |

Internal references: #3597 requires two visible controls, stored state, child dialogue grounded only in stored facts, an Act II end card that names the shortcut answer, question, and player answer, slot restoration, and 390×844 served-page coverage driven by visible-control taps. `docs/CONSTITUTION.md` C2 requires player-visible input; C5 prohibits false memories; C6 requires this research before the later story documents.

## What we adopt / what we reject

- **Adopt:** Give each visible answer a distinct, durable stored value and render that exact value in the Act II end-card recall. This makes the recalled memory attributable to a player tap rather than inferred branch state. (R1; R2 as design inference, see above)
- **Adopt:** Preserve the child question and selected answer with the existing slot state so a fresh session reconstructs the same end card. (R2)
- **Reject:** A generic child-memory line or a default answer on restore, because either can claim an action the player did not take. (R2; C5)
- **Reject:** Coverage that sets answer state through a harness hook, because it does not establish that a player can reach the result through visible controls. (C2)

## Open questions for the spec

- What exact question, “I don't know” label, and confident-answer label fit the current Act II child scene?
- Which existing slot field and Act II end-card model should retain the question, shortcut answer, and selected answer?
- Which two shortcut branches can reach the choice and end card through a served 390×844 tap-driven route?
