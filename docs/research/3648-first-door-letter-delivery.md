# Research — #3648 First-door letter delivery

**Story:** #3648 · **Epic:** #3646 · **Date:** 2026-12-25

## Question

How should the first-door choice remain legible when the player reaches Act III and delivers the letter, without inventing facts the player did not establish?

## Sources

| # | Source (link) | Read | What it tells us |
|---|---|---|---|
| R1 | [Li et al., *Interactive narratives reveal the personalizing effect of agency on episodic memory*](https://pmc.ncbi.nlm.nih.gov/articles/PMC13402355/) | 2026-12-25 | In its choose-your-own-adventure experiment, fuller control produced more individualized recall and stronger links between temporally adjacent events. This supports making the first-door decision legible at the later delivery rather than treating it as disposable route state. |
| R2 | [Sarah Stang, “This Action Will Have Consequences”: Interactivity and Player Agency](https://www.gamestudies.org/1901/articles/stang/) | 2026-12-25 | The article cautions that branching narratives can offer false choices when outcomes converge without meaningful differentiation. It discusses character reactions as a way choices can remain meaningful without imposing a good/bad score. |

Internal references: #3648 requires a visible Act III continuation after either first-door choice; distinct recipient text, controls, and stored scene IDs; a recipient reaction grounded only in stored facts; server-side outcome storage; and a served 390×844 tap-driven path for both branches. `docs/CONSTITUTION.md` C2 requires visible-control input, C5 prohibits false memories, and C6 places this research before later story documents.

## What we adopt / what we reject

- **Adopt:** Preserve a durable first-door choice value and render distinct recipient-facing text and controls at delivery for each branch. This gives the later scene a player-legible consequence rather than a hidden route variation. (R1; R2)
- **Adopt:** Write the recipient reaction from the recorded first-door choice and delivery facts only, then store the delivery outcome so later recall remains attributable to player actions. (R1; C5)
- **Adopt:** Specify one served 390×844 route for each branch using taps on the visible first-door, continuation, and delivery controls. (C2)
- **Reject:** A shared Act III recipient scene whose wording, controls, and scene identity do not differ by first-door choice, because it would make the earlier choice a false distinction. (R2)
- **Reject:** A recipient line inferred from an unrecorded motive, unread letter content, or unselected choice, because it would create a false memory. (C5)

## Open questions for the spec

- Which recipient corresponds to “Pocket it unread,” and which corresponds to reading the name?
- What exact visible continuation and delivery-control labels fit the corridor and Act III scenes?
- Which server-side outcome field and scene IDs can preserve both branches across reload or return?
- Which served-page spec can tap each full route at 390×844 without `window.__game` input?
