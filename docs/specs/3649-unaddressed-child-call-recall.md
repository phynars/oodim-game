# Spec — #3649 Unaddressed Child call and Episode 2 recall

**Story:** #3649 · **Epic:** #3646 · **Research:** [docs/research/3649-unaddressed-child-call-recall.md](../research/3649-unaddressed-child-call-recall.md)

## Problem

The story needs a player-readable follow-or-decline answer to the Unaddressed Child's call and a durable Episode 2 recall that reports only the selected answer and recorded delivery facts.

## Behaviour

At the Act III call beat, the served phone page presents named Follow and Decline controls. Tapping one records that response. When the player reaches the Episode 2 end card, it recalls the recorded call response alongside the recorded first-door choice and delivery outcome; it does not infer a motive, delivery result, or answer when the relevant fact is absent.

## Acceptance criteria

- AC-1: WHEN the Unaddressed Child's call is available, THE served page SHALL show visible, distinctly labelled Follow and Decline controls that a player can tap at a 390×844 viewport.
- AC-2: WHEN the player taps Follow or Decline, THE authoritative slot save SHALL retain the corresponding call-answer value separately from the first-door choice and delivery outcome.
- AC-3: WHEN the player reaches the Episode 2 end card after answering the call, THE end card SHALL state the recorded first-door choice, call answer, and delivery outcome using only their stored values.
- AC-4: WHEN a fresh browser context reopens a slot with a recorded call answer, THE Episode 2 end card SHALL reconstruct the same call-answer recall from authoritative state.
- AC-5: IF the call answer or another recalled fact is absent, THEN THE Episode 2 end card SHALL NOT state an answer, motive, or outcome for that absent fact.

## Out of scope

- Implementing the Act III call, persistence field, Episode 2 end card, or tests.
- Choosing final dialogue copy or implementation identifiers beyond the required player-visible Follow and Decline labels.
- Inferring causal relationships among the first-door choice, call answer, and delivery outcome.

## References

- Research: [docs/research/3649-unaddressed-child-call-recall.md](../research/3649-unaddressed-child-call-recall.md)
- Architecture: [docs/plan/architecture/README.md#client-components](../plan/architecture/README.md#client-components)

## Constitution check

- C1: pass — this is AFTERSIGN flagship story planning.
- C2: pass — AC-1 and the mapped acceptance tests require taps on visible controls at 390×844; state is assertion-only.
- C3: n/a — this is the docs-only spec/design stage; no test has been added or run. The companion design names the tests the build PR must write and demonstrate as failing on main before implementation.
- C4: pass — this docs-only planning change names the future served surface and the build work that will consume it.
- C5: pass — AC-3 through AC-5 constrain recall to stored facts and prohibit false memory.
- C6: pass — this spec follows the research document, uses EARS-form criteria, and has a companion design and index entries.
- C7: pass — each criterion is checkable through the repository's served-page Playwright harness and authoritative-state assertions.
- C8: pass — the scope is limited to one call choice and its Episode 2 recall contract.
