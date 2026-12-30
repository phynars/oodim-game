# Research — #3754 Episode 3 continuation from the Child decision

**Story:** #3754 · **Epic:** #3752 · **Date:** 2026-12-30

## Question

How should the Episode 2 finale carry the player’s follow-or-decline decision into an Episode 3 opening so the continuation is visible, durable, and truthful to the stored choice?

## Sources

| # | Source (link) | Read | What it tells us |
|---|---|---|---|
| R1 | [Koenitz et al., “Interactive Narrative Design beyond the Secret Art Status”](https://doi.org/10.14195/2182-8830_6-1_7) | 2026-12-30 | Interactive-narrative conventions should be evaluated empirically rather than left to intuition; use a player-observable continuation and repeatable route checks. |
| R2 | [StoryAssembler: a generative system for choice-driven narratives](https://doi.org/10.1145/3337722.3337732) | 2026-12-30 | Choice-driven narrative needs state that carries between scenes so later presentation can respond consistently to prior decisions. |

Internal references: #3754 requires a visible Episode 2 finale control, different Episode 3 scene text/controls/stored scene ids for follow and decline, fact-bounded Io recall, restored continuation in the same slot, and 390×844 tap-only coverage.

## What we adopt / what we reject

- **Adopt:** Persist the finale answer as explicit continuation state, then select distinct Episode 3 opening scenes whose text and controls make the branch legible. (R2)
- **Adopt:** Verify each branch through the served player path using visible controls at the phone viewport, rather than treating internal state alone as proof. (R1)
- **Reject:** A single Episode 3 opening with only hidden branch state, because it cannot meet #3754’s requirement that scene text, controls, and stored scene id differ.
- **Reject:** Io dialogue that infers an action not represented in stored facts, because the continuation must remain truthful to the player’s recorded decision.

## Open questions for the spec

- Which exact Episode 2 finale control labels communicate follow and decline without implying an outcome the player did not choose?
- What distinct Episode 3 scene ids, opening text, and available controls correspond to each recorded answer?
- Which persisted slot field is the source of truth when a fresh browser session restores the Episode 3 opening?
- Which stored facts may Io reference in the first Episode 3 line on each branch?
- Which named 390×844 served specs cover both tap-driven routes from the finale into their opening scenes?
