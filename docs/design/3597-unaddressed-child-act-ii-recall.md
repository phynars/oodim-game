# Design — #3597 Unaddressed Child Act II recall

**Story:** #3597 · **Spec:** [docs/specs/3597-unaddressed-child-act-ii-recall.md](../specs/3597-unaddressed-child-act-ii-recall.md) · **Architecture:** [docs/plan/architecture/README.md#client-components](../plan/architecture/README.md#client-components)

## Components

No new runtime component is needed. The feature already ships (#3055, #3067):

- `aftersign/src/episodeTwoActOneEnding.js` holds `UNADDRESSED_CHILD_ANSWER_COPY` (`:10-13`) and `UNADDRESSED_CHILD_RESPONSE_COPY` (`:15-18`). `actTwoOpeningForStory` reads `story.unaddressedChildAnswer` (`:166-168`). The Act II card renderer draws the question and the `data-unaddressed-child-answer` buttons (`:241-252`), or, once the Child is answered, the response and the `data-act-two-end-card` line (`:214`).
- `aftersign/src/runtime/persistence.js:97-100` lets only `i-dont-know` and `i-know-where-to-begin` into the authoritative save, kept apart from `story.nikoShortcutAnswer`.

The only remaining work is test coverage: one served case for `refuse` × `i-know-where-to-begin`.

```mermaid
flowchart LR
  P[Player at 390×844] --> UI["Act II card: 'Where do you begin?' + two buttons"]
  UI --> R[episodeTwoActOneEnding.js renderer]
  R --> S["Authoritative save: story.unaddressedChildAnswer"]
  S --> F[Fresh-context restore]
  R --> E["data-act-two-end-card"]
  F --> E
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant UI as Act II card
  participant G as main.js / renderer
  participant S as Authoritative slot save
  participant E as Act II end card

  G->>UI: "Unaddressed Child: Where do you begin?" + "I don't know." / branch-specific confident label
  P->>UI: tap a data-unaddressed-child-answer button
  UI->>G: answer id (i-dont-know | i-know-where-to-begin)
  G->>S: save story.unaddressedChildAnswer (nikoShortcutAnswer unchanged)
  G->>E: "Shortcut answer: <take|refuse>. … Where do you begin? Your answer: <canonical copy>"
  P->>UI: open same slot in fresh browser context
  S-->>G: shortcut + Child answer ids
  G->>E: same end-card text
```

## Data

Unchanged from main. `story.unaddressedChildAnswer` is `i-dont-know`, `i-know-where-to-begin` or `null`. `story.nikoShortcutAnswer` is `take`, `refuse` or `null`. The end card prints the canonical copy for the id, not the branch-specific button label.

## Test map

Existing tests are in `aftersign/e2e/unaddressed-child-answer.spec.ts` (UCA, `take` branch only) and `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` (ACT, both branches: `take` taps the confident control, `refuse` taps "I don't know.").

| AC | Test file | Test name | Fails on main because |
|---|---|---|---|
| AC-1 | UCA | `shows both Unaddressed Child answers as tappable visible controls on the Act II card at 390x844` (take labels, exact) | Does not fail. The behaviour shipped in #3055/#3067. |
| AC-1 | ACT | `opens the ${answer} Act II card from the visible continuation control` (both branches; confident label matched by regex only) | Does not fail. Shipped. |
| AC-2 | UCA | `persists each tapped Unaddressed Child answer in the authoritative slot save` | Does not fail. Shipped. |
| AC-3 | UCA | `names the selected Unaddressed Child answer on the Act II end card` | Does not fail. Shipped. |
| AC-4 | UCA | `restores the selected Unaddressed Child answer on the Act II end card in a fresh browser context` | Does not fail. Shipped. |
| AC-5 | To add to UCA | `recalls the refuse-branch confident answer on the Act II end card and after fresh-context restore` | Expected to pass on main. No existing spec taps "I know where to begin the long way." or asserts its exact label, so this adds coverage only. Fail-to-pass does not apply, and the build PR must say so rather than claim a red test. |

## Risks

- Writing a "new" fail-to-pass spec for AC-1–AC-4 would duplicate UCA and could not fail on main. Extend UCA instead.
- AC-5 must reach the `refuse` opening by tapping visible controls (via `playRoute` and the `refuse` shortcut choice), not by writing `story.*` through `window.__game`.
- The end card's canonical copy ("I know where to begin.") is shorter than the tapped label. Tests must assert the canonical copy, or they will fail against correct served behaviour.
