# Design — #3602 design for #3596 Shortcut answer decides the Act II start

**Stage:** #3602 specification · **Story:** #3596 · **Spec:** [Shortcut answer decides the Act II start](../specs/3596-shortcut-answer-act-ii-start.md) · **Architecture:** [AFTERSIGN at a glance](../plan/architecture/README.md#aftersign-at-a-glance)

## Components

`aftersign/main.js` coordinates the route and persisted story state. The Episode 2 Act I ending renderer exposes the visible `Continue to Act II` control. The Act II opening resolver selects a stable opening from `story.nikoShortcutAnswer`, and the opening renderer publishes the matching card. The authoritative save restores that selected state after reload. The served Playwright contract reaches each route through visible controls.

```mermaid
flowchart LR
  P[Player at 390x844] --> C[Continue to Act II control]
  C --> M[main.js route orchestration]
  M --> S[Authoritative save: story.nikoShortcutAnswer]
  S --> R[Act II opening resolver]
  R --> T[Take opening card]
  R --> F[Refuse opening card]
  T --> U[Served page]
  F --> U
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant UI as Served page
  participant M as main.js
  participant S as Authoritative save
  P->>UI: tap shortcut answer
  UI->>M: record take or refuse
  M->>S: persist story.nikoShortcutAnswer
  P->>UI: tap Continue to Act II
  UI->>M: request continuation
  M->>S: read saved shortcut answer
  M-->>UI: render matching Act II opening
  P->>UI: reload page
  UI->>S: restore saved story state
  S-->>UI: restore matching Act II opening
```

## Data

`story.nikoShortcutAnswer` is the durable branch input and holds `take` or `refuse`. The matching Act II opening is `episode-two-act-two-take-opening` or `episode-two-act-two-refuse-opening`. The continuation beat and the selected opening must be restored from the authoritative save, rather than inferred from an unchosen route. `unaddressedChildAnswer` is not read or changed by this story.

## Test map

This documentation-stage PR adds no tests and does not verify the runtime on main. The listed contracts are build-stage targets; their names and paths were inspected in the repository, but their fail-to-pass status must be established by the later tests-stage PR before implementation.

| AC | Planned test file | Planned test name | Build-stage assertion |
|---|---|---|---|
| AC-1 | `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` | `shows and taps Continue to Act II from the Act I ending card at 390x844` | A visible continuation control is reachable on the served page. |
| AC-2 | `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` | `opens the take Act II card from the visible continuation control` | A pointer-tap `take` route renders the named card and quiet-door copy. |
| AC-3 | `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` | `opens the refuse Act II card from the visible continuation control` | A pointer-tap `refuse` route renders the named card and long-way copy. |
| AC-4 | `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` | paired `opens the take/refuse Act II card from the visible continuation control` cases | Each route asserts its own card and excludes the other opening copy. |
| AC-5 | `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` | `restores each selected Act II opening after reload (take/refuse)` | Each saved route restores its answer-selected opening. |

## Risks

- Selecting an opening from transient UI state can swap or erase the answer after reload; the resolver must use durable story state.
- Shared copy across both openings would obscure the answer's consequence and violate the branch visibility required by the research.
- A state-mutating harness route would not demonstrate player reachability; the mapped contract must tap visible controls on the served page.
