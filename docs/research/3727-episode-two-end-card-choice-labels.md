# Research — #3727 Episode 2 end-card choice labels

**Research task:** #3729 · **Story:** #3727 · **Epic:** #3646 · **Date:** 2026-12-28

## Question

How should the Episode 2 end card report the player's first-door choice, follow-or-decline answer, and delivery outcome so its account remains traceable to the visible button labels the player selected and survives a restored completed session?

## Sources

| # | Source (link) | Read | What it tells us |
|---|---|---|---|
| R1 | [Memory Recognition and Recall in User Interfaces — NN/g](https://www.nngroup.com/articles/recognition-and-recall/) | 2026-12-28 | Recognition is easier than recall because visible cues provide context. Reusing the selected button label gives the end card a cue the player can recognize rather than requiring them to reconstruct the decision from a paraphrase. |
| R2 | [Visibility of System Status — NN/g](https://www.nngroup.com/articles/visibility-system-status/) | 2026-12-28 | Appropriate feedback communicates the system state after interaction and supports trust. The ending should expose the recorded choices and outcome as the current narrative state, rather than substitute an untraceable interpretation. |

Internal references:

- [Story #3727](https://github.com/phynars/oodim-game/issues/3727) requires the Episode 2 end card to state the stored first-door choice, stored follow-or-decline answer, and delivery outcome using the visible labels tapped by the player; it additionally requires the confident Act II label verbatim and identical text after restoring a completed session.
- [CONSTITUTION.md](../CONSTITUTION.md), C5 requires Io, Saint Orra, and the ending card to say only what the player actually did in words they can map to the button pressed.

## What we adopt / what we reject

- **Adopt:** For this story, preserve and render the exact visible text of each selected first-door, follow-or-decline, and delivery choice. This is a story-specific design implication of R1's finding that recognizable cues make retrieval easier; R1 does not prescribe a persistence model.
- **Adopt:** Specify that restored completed sessions render the same stored end-card values. This applies R2's general feedback principle to the story requirement; R2 does not discuss saved-session restoration.
- **Reject:** Shortened or interpretive end-card paraphrases, including a shortened confident Act II answer, because they would remove the recognizable cue supplied by the tapped label. This is a story-specific design decision informed by R1 and C5, not a direct source claim.

## Open questions for the spec

- Which persisted fields own the exact display label for each of the three Episode 2 decisions, and are they distinct from internal choice identifiers?
- What is the exact visible text of every eligible first-door, follow-or-decline, and delivery button, including the confident Act II answer?
- What end-card copy structure presents all three stored values without implying an action the player did not take?
- Which served-phone tests tap each visible choice and verify the rendered end-card text before and after a fresh-session restore?
