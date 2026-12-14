# Research — #3483 Shortcut-answer Act II continuation

**Story:** #3483 · **Research task:** #3484 · **Epic:** #3030 · **Date:** 2026-12-14

## Question

How should the Act I end card make the player's stored shortcut answer produce a distinct, durable, and legible Act II opening without implying a branch that restore cannot reproduce?

## Sources

| # | Source (link) | Read | What it tells us |
|---|---|---|---|
| R1 | [Thomas Grip, “Choices, Consequences and the Ability to Plan”](https://frictionalgames.com/2017-06-choices-consequences-and-the-ability-to-plan/) | 2026-12-14 | A choice needs consequences consistent with the player's mental model; otherwise the ability to plan and the feeling of meaningful play break down. |
| R2 | [S. P. Robertson and D. M. Young, “Foreseeing Meaningful Choices”](https://doi.org/10.1609/aiide.v10i1.12716) | 2026-12-14 | A choice contributes to player agency when it leads to meaningfully different content. |

Internal reference: [`docs/design/3032-act-i-end-card-act-ii-continuation.md`](../design/3032-act-i-end-card-act-ii-continuation.md) is prior design guidance that describes `story.episodeTwoActOneEnded`, `state.scene.beat`, `story.nikoShortcutAnswer`, and `restoreFlagshipBeat`. This research did not independently verify their current runtime semantics; the subsequent spec/design work must read their owning implementation before making behavioral claims.

## What we adopt / what we reject

- **Adopt:** Give the stored `take` and `refuse` answers visibly different Act II opening text and controls, and name the selected button in the opening copy, so the player can connect their prior action to its consequence. (R1, R2)
- **Adopt:** Specify a distinct stable Act II beat before save and use that beat to select the restored opening, with the answer selecting the opening. The future implementation must verify this against the persistence and restore owners before adoption. (R1)
- **Reject:** A single Act II opening with only a hidden answer field or identical visible controls. That would not give the player meaningfully different content. (R2)
- **Reject:** Clearing `episodeTwoActOneEnded` as the proposed Act II transition mechanism. The next design must verify the flag's live ownership and restore relationship before selecting a transition authority.

## Open questions for the spec

- Which exact stable beat identifiers should represent the `take` and `refuse` openings, and which renderer owns their copy and next controls?
- Which visible controls distinguish the two openings while keeping the next beat reachable by phone tap?
- What served 390×844 Playwright route can establish each stored answer through only visible taps before tapping “Continue to Act II”?
