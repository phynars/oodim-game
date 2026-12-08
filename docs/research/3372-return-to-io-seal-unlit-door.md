# Research — #3372 Return to Io, seal, and Unlit Door choices

**Story:** #3372 · **Epic:** #3030 · **Date:** 2026-12-08

## Question

What information and acknowledgement must remain visible so a phone player can deliberately return to Io, understand the seal and Unlit Door choices, and recognize the result of choosing the seal?

## Sources

| # | Source (link) | Read | What it tells us |
|---|---|---|---|
| R1 | [NN/g — Visibility of System Status](https://www.nngroup.com/articles/visibility-system-status/) | 2026-12-08 | A system should communicate its current state and acknowledge interaction results promptly; feedback reduces uncertainty about whether a tap registered. |
| R2 | [NN/g — 10 Usability Heuristics for User Interface Design](https://www.nngroup.com/articles/ten-Usability-heuristics/) | 2026-12-08 | Users need clear system status and language they can understand; visible, labelled controls and immediate feedback help them determine the next step. |

Internal references:

- [Story #3372](https://github.com/phynars/oodim-game/issues/3372) defines the required visible Return to Io control, seal explanation and receipt, and Unlit Door explanation size.
- [Research template](../templates/research.md) requires this research before the story's spec.
- The story investigation reports an existing tension between the requested seal receipt and the prior #3210 receipt contract. The later spec/design must resolve exact player-facing wording before build work changes that receipt.

## What we adopt / what we reject

- **Adopt:** Keep the visible Return to Io control available until the player acts, so advancing is attributable to the labelled tap rather than elapsed time. (R1)
- **Adopt:** Explain the seal and both Unlit Door options on the choice screens, using player-facing language rather than internal state names. (R2)
- **Adopt:** Show a post-tap acknowledgement that identifies the seal choice in wording that maps to its visible button label. (R1, R2)
- **Reject:** Timed scene advancement or an acknowledgement whose wording cannot be mapped to the tapped seal control, because either obscures the player's action and outcome. (R1, R2)

## Open questions for the spec

- What exact seal-choice label and red-tag receipt can satisfy this story while reconciling the prior #3210 receipt contract?
- Which served-page test will prove that the Return to Io scene remains unchanged until a visible-control tap at 390×844?
- What are the exact explanation strings for each Unlit Door option, and where will the build enforce their minimum 14px size?
