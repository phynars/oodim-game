# Spec — #3597 Unaddressed Child Act II recall

**Story:** #3597 · **Epic:** #3030 · **Research:** [docs/research/3597-unaddressed-child-act-ii-recall.md](../research/3597-unaddressed-child-act-ii-recall.md) · **Prior spec:** [docs/specs/3033-unaddressed-child-answer.md](3033-unaddressed-child-answer.md)

## Problem

Most of #3597's behaviour already ships on `main`. #3055 added the Unaddressed Child answer and #3067 moved it onto the Act II card. Main already shows the Child's question, two answer controls, a separate saved answer, an Act II end card that names the shortcut answer, the question and the answer, and a fresh-context restore. This spec records that served contract as it is today. It then names the one combination no served spec plays: the **refuse** shortcut followed by the **confident** Child answer.

## Behaviour (as served on main)

On the Act II card for either shortcut opening, the Unaddressed Child asks **"Unaddressed Child: Where do you begin?"** (`aftersign/src/episodeTwoActOneEnding.js:241`). Two buttons carry `data-unaddressed-child-answer` (`:243-252`):

| Stored id | `take` opening label | `refuse` opening label |
|---|---|---|
| `i-dont-know` | "I don't know." | "I don't know." |
| `i-know-where-to-begin` | "I know where to begin by the quiet door." | "I know where to begin the long way." |

The tapped id is saved as `story.unaddressedChildAnswer`. The authoritative save accepts only those two ids (`aftersign/src/runtime/persistence.js:97-100`), and the field is kept apart from `story.nikoShortcutAnswer`. The end card (`episodeTwoActOneEnding.js:214`) reads: `Act II complete. Shortcut answer: <take|refuse>. Unaddressed Child: Where do you begin? Your answer: <canonical copy>`. The canonical copy is "I don't know." or "I know where to begin." (`episodeTwoActOneEnding.js:10-13`). The branch-specific endings on the confident button label are not part of it.

## Acceptance criteria

- AC-1: WHEN the player reaches the Act II card from either shortcut opening, THE served page SHALL show "Unaddressed Child: Where do you begin?" and two visible tappable controls: "I don't know." and the branch-specific confident control ("I know where to begin by the quiet door." after `take`, "I know where to begin the long way." after `refuse`).
- AC-2: WHEN the player taps a Child answer control, THE authoritative slot save SHALL store `story.unaddressedChildAnswer` as `i-dont-know` or `i-know-where-to-begin` and SHALL NOT change `story.nikoShortcutAnswer`.
- AC-3: WHEN the player has answered the Child, THE Act II end card SHALL contain "Shortcut answer: <stored shortcut>", "Where do you begin?" and "Your answer: <canonical copy of the stored id>".
- AC-4: WHEN a fresh browser context opens the same slot after the Child was answered, THE Act II end card SHALL show the same text, rebuilt from authoritative state.
- AC-5 (the remaining gap): WHEN a served 390×844 spec plays the `refuse` opening and taps the control labelled exactly "I know where to begin the long way.", THE end card SHALL contain "Shortcut answer: refuse" and "Your answer: I know where to begin.", and a fresh context SHALL restore that same text.

## Out of scope

- Changing the question copy, the button labels, the end-card format or the save schema. AC-1–AC-4 describe served behaviour and must not be rewritten as new requirements.
- Making the end card repeat the branch-specific button label instead of the canonical answer copy. That would be a copy change with its own story.
- Giving legacy slots with no stored Child answer a default answer.

## References

- Research: [docs/research/3597-unaddressed-child-act-ii-recall.md](../research/3597-unaddressed-child-act-ii-recall.md)
- Prior spec for the shipped feature: [docs/specs/3033-unaddressed-child-answer.md](3033-unaddressed-child-answer.md)
- Architecture: [docs/plan/architecture/README.md#client-components](../plan/architecture/README.md#client-components)
- Served code: `aftersign/src/episodeTwoActOneEnding.js`, `aftersign/src/runtime/persistence.js`
- Existing served specs: `aftersign/e2e/unaddressed-child-answer.spec.ts`, `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts`

## Constitution check

- C1: pass — AFTERSIGN Act II story work.
- C2: pass — every mapped test taps visible served controls at 390×844. Page state is used only for assertions.
- C3: pass with a caveat. AC-1–AC-4 map to existing named tests that already pass on `main`, because #3055/#3067 shipped the behaviour, so no fail-to-pass test exists for them. AC-5 adds coverage for behaviour that already ships and is expected to pass on `main` too. It is harness-only coverage, not a fail-to-pass build. The design records this rather than claiming a red test.
- C4: pass — docs-only. The consuming work is the AC-5 coverage under #3597. #3597 can then be closed against the served contract.
- C5: pass — AC-3/AC-4 tie the recall to the stored id, and legacy slots get no default.
- C6: pass — follows the research doc, with EARS criteria. The companion design has diagrams and a test map.
- C7: pass — every AC can be checked on the served page through the repository's Playwright harness.
- C8: pass — scope is one missing branch × answer combination.
