# Spec — #3597 Unaddressed Child Act II recall

**Story:** #3597 · **Epic:** #3030 · **Research:** [docs/research/3597-unaddressed-child-act-ii-recall.md](../research/3597-unaddressed-child-act-ii-recall.md)

## Problem

The Act II ending needs to recall the answer the player actually gave the Unaddressed Child, rather than infer a generic memory or invent an answer after restoration.

## Behaviour

After either shortcut opening, the served Act II dialogue asks the Unaddressed Child’s question, **“Where do I begin?”**, with two visible answers: **“I don't know.”** and **“I know where to begin.”** The player taps one answer. The same slot’s Act II end card names the selected shortcut answer, that question, and the exact selected answer. Reopening the slot in a fresh browser context reconstructs that same recall from authoritative state.

## Acceptance criteria

- AC-1: WHEN the player reaches the Unaddressed Child from either Act II shortcut opening, THE served dialogue SHALL present “Where do I begin?” and visible tappable controls labelled “I don't know.” and “I know where to begin.”
- AC-2: WHEN the player taps an Unaddressed Child answer control, THE authoritative slot save SHALL store the distinct selected answer without changing the shortcut-answer fact.
- AC-3: WHEN the player reaches the Act II end card after selecting an Unaddressed Child answer, THE end card SHALL name the selected shortcut answer, “Where do I begin?”, and the exact answer label the player tapped.
- AC-4: WHEN a fresh browser context restores the same slot after an Unaddressed Child answer was selected, THE Act II end card SHALL reconstruct the shortcut answer, question, and exact selected answer from authoritative state.

## Out of scope

- Implementing the controls, save schema, Act II ending card, or Playwright tests; those belong to build work for #3597.
- Assigning a default Child answer to legacy slots that do not contain an answer.
- Changing the meaning or stored values of `story.nikoShortcutAnswer`.

## References

- Research: [docs/research/3597-unaddressed-child-act-ii-recall.md](../research/3597-unaddressed-child-act-ii-recall.md)
- Architecture: [docs/plan/architecture/README.md#client-components](../plan/architecture/README.md#client-components)

## Constitution check

- C1: pass — the planned work is AFTERSIGN Act II story work.
- C2: pass — AC-1 and its mapped tests require pointer taps on visible served controls at 390×844; assertion surfaces do not supply input.
- C3: pass — the design assigns every AC a planned named test; the later build must add those tests and establish their fail-to-pass evidence before implementation.
- C4: pass — the build delivers a served-page interaction and recall; this documentation names #3597 as the consuming build work.
- C5: pass — AC-3 and AC-4 require the exact tapped answer and prohibit a default for absent legacy data.
- C6: pass — this spec follows the research document and EARS criteria; the companion design supplies diagrams and a test map.
- C7: pass — the visible controls, authoritative save, and fresh-context restoration are verifiable through the served page and repository harness.
- C8: pass — the scope is limited to one question, two answers, and their truthful recall.
