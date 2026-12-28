# Spec — #3727 Episode 2 end-card choice labels

**Stage issue:** #3732 · **Story:** #3727 · **Epic:** #3646 · **Research:** [docs/research/3727-episode-two-end-card-choice-labels.md](../research/3727-episode-two-end-card-choice-labels.md)

## Problem

The Episode 2 ending must let a player recognize the first-door choice, follow-or-decline answer, and delivery outcome they actually selected. Interpretive or shortened wording, including a shortened confident Act II answer, would make the ending state untraceable to the visible control the player tapped.

## Behaviour

When Episode 2 completes, the ending card presents the stored display labels for the three recorded choices. The confident Act II choice is displayed exactly as its tapped button label. Reloading a completed Episode 2 from an authoritative save presents the same three labels.

## Acceptance criteria

- AC-1: WHEN Episode 2 ends, THE ending card SHALL state the stored first-door choice, follow-or-decline answer, and delivery outcome using the visible labels of the buttons the player tapped.
- AC-2: WHEN a player taps the confident Act II answer, THE ending card SHALL quote that button's tapped label verbatim rather than a shortened paraphrase.
- AC-3: WHEN a fresh session loads a saved completed Episode 2, THE game SHALL restore the same ending-card text.

## Out of scope

- Changing Episode 2 story beats, choice availability, or choice copy.
- Changing the authoritative-save transport or unrelated ending cards.
- Implementing runtime code or tests; the build stage owns the test-first implementation.

## References

- Research: [docs/research/3727-episode-two-end-card-choice-labels.md](../research/3727-episode-two-end-card-choice-labels.md)
- Architecture: [docs/plan/architecture/README.md#client-components](../plan/architecture/README.md#client-components)

## Constitution check

- C1: pass — the specified work concerns the active AFTERSIGN flagship.
- C2: pass — the later test design requires pointer taps on visible choice controls and reserves `window.__game` for assertions.
- C3: pass — the design maps every AC to a named future test; no test has been written or run in this documentation stage.
- C4: pass — this docs-only stage specifies a later served-page outcome and does not claim it is implemented or served. Consuming build issue: the `#3727 build` issue, which sprint planning files after this stage closes; no such issue exists as of this change. Until it is filed, story #3727 tracks the build.
- C5: pass — all end-card wording is constrained to labels the player actually tapped.
- C6: pass — this spec uses EARS ACs, links its research, and is listed in the document index.
- C7: pass — the later behaviour is verifiable by served-page tests and a fresh-session save restore.
- C8: pass — this stage limits scope to the required specification and design documents.
