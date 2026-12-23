# Design — #3597 Unaddressed Child Act II recall

**Story:** #3597 · **Spec:** [docs/specs/3597-unaddressed-child-act-ii-recall.md](../specs/3597-unaddressed-child-act-ii-recall.md) · **Architecture:** [docs/plan/architecture/README.md#client-components](../plan/architecture/README.md#client-components)

## Components

The later build adds Child-answer controls to `aftersign/main.js`, persists a separate `story.unaddressedChildAnswer` through `aftersign/src/runtime/persistence.js`, and renders an Act II ending recall from the saved shortcut and Child-answer facts. `story.nikoShortcutAnswer` remains the existing shortcut-opening fact and is read, not overwritten, by this story.

```mermaid
flowchart LR
  P[Player at 390×844] --> UI[Served Child question and answer controls]
  UI --> G[aftersign/main.js Act II beat hub]
  G --> S[Authoritative slot save]
  S --> R[Fresh-context restore]
  G --> E[Act II end-card recall]
  R --> E
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant UI as Served dialogue panel
  participant G as main.js
  participant S as Authoritative slot save
  participant E as Act II end card

  G->>UI: show shortcut-specific Child question and two answers
  P->>UI: tap “I don't know.” or “I know where to begin.”
  UI->>G: selected answer
  G->>S: save story.unaddressedChildAnswer
  G->>E: recall shortcut answer, question, and selected label
  P->>UI: reopen same slot in fresh browser context
  UI->>S: load authoritative slot state
  S-->>G: shortcut and Child-answer facts
  G->>E: reconstruct the same recall
```

## Data

The build introduces `story.unaddressedChildAnswer` as a durable field with two distinct values corresponding to **“I don't know.”** and **“I know where to begin.”** It is stored separately from `story.nikoShortcutAnswer`, which retains the Act II shortcut opening (`take` or `refuse`). The ending reads both fields and the fixed Child question; an absent Child-answer field produces no invented recall for legacy slots.

## Test map

| AC | Test file | Test name | Fails on main because |
|---|---|---|---|
| AC-1 | Planned: `aftersign/e2e/unaddressed-child-act-ii-recall.spec.ts` | `presents the Child question and both tappable answers after each shortcut at 390x844` | Unverified in this docs-only PR; the build must first demonstrate the test fails on main. |
| AC-2 | Planned: `aftersign/e2e/unaddressed-child-act-ii-recall.spec.ts` | `stores the tapped Child answer without changing the shortcut answer` | Unverified in this docs-only PR; the build must first demonstrate the test fails on main. |
| AC-3 | Planned: `aftersign/e2e/unaddressed-child-act-ii-recall.spec.ts` | `recalls the tapped shortcut answer, Child question, and exact Child answer on the Act II end card` | Unverified in this docs-only PR; the build must first demonstrate the test fails on main. |
| AC-4 | Planned: `aftersign/e2e/unaddressed-child-act-ii-recall.spec.ts` | `restores the exact Child recall in a fresh browser context` | Unverified in this docs-only PR; the build must first demonstrate the test fails on main. |

## Risks

- Reusing `story.nikoShortcutAnswer` would conflate the shortcut with the Child’s independent answer and could corrupt the opening recall.
- A generic or default end-card line would violate the requirement to recall only the answer the player actually tapped.
- A test that writes answer state through `window.__game` would not prove player reachability; the mapped tests must tap rendered controls and use state only for assertions.
