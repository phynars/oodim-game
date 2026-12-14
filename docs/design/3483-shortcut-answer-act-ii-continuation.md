# Design — #3483 Shortcut-answer Act II continuation

**Story:** #3483 · **Documentation stage:** #3486 · **Spec:** [Shortcut-answer Act II continuation](../specs/3483-shortcut-answer-act-ii-continuation.md) · **Architecture:** [AFTERSIGN at a glance](../plan/architecture/README.md#aftersign-at-a-glance)

## Components

`aftersign/main.js` owns page state, persistence invocation, and re-rendering. Its `advanceToActTwoOpening` reads `state.story.nikoShortcutAnswer`, maps it through `ACT_TWO_OPENING_BEATS`, assigns `state.scene.beat`, then persists before rendering. `aftersign/src/episodeTwoActOneOrchestrator.js` resolves whether the active beat is an Act II opening and renders either that opening or the Act I ending card. It accepts the continuation callback but does not own persistence.

```mermaid
flowchart LR
  P[Player] --> C[Visible Continue to Act II control]
  C --> M[main.js: advanceToActTwoOpening]
  M --> A[ACT_TWO_OPENING_BEATS]
  A --> S[state.scene.beat]
  S --> D[authoritative persistence]
  D --> R[main.js: renderText]
  R --> O[episodeTwoActOneOrchestrator]
  O --> V[Answer-specific Act II opening]
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant UI as Rendered ending card
  participant M as main.js
  participant Save as Authoritative save
  participant O as Act II orchestrator
  P->>UI: tap "Continue to Act II"
  UI->>M: onContinueToActTwo()
  M->>M: map stored nikoShortcutAnswer to opening beat
  M->>Save: persist state.scene.beat
  Save-->>M: persisted
  M->>O: renderText() resolves active opening
  O-->>P: render matching Act II opening
  Note over P,O: Reload restores the persisted beat and resolves this opening again
```

## Data

- Read: `state.story.nikoShortcutAnswer`, constrained to `take` or `refuse` during boot hydration.
- Write: `state.scene.beat`, set to the answer-mapped value from `ACT_TWO_OPENING_BEATS`.
- Durability: `advanceToActTwoOpening` marks state dirty and awaits authoritative persistence before rendering. On restore, the current beat is passed to `resolveEpisodeTwoActOneOrchestration`; `main.js` selects the Act II branch before the Act I ending branch.
- Boundary: `episodeTwoActOneEnded` remains an Act I completion fact; it must not be cleared to enter Act II.

## Test map

| AC | Test file | Test name | Fails on main because |
|---|---|---|---|
| AC-1 | `aftersign/e2e/shortcut-answer-act-ii-continuation-served.spec.ts` | `take shortcut answer continues through the visible Act II control` | The future regression test must tap the rendered control and assert the persisted `take` opening beat; no story-specific test exists yet. |
| AC-1 | `aftersign/e2e/shortcut-answer-act-ii-continuation-served.spec.ts` | `Act II opening does not render until its beat is persisted` | On main `advanceToActTwoOpening` assigns the opening beat before the save resolves, so a refused authoritative save (503) still renders the opening and the test's `toHaveCount(0)` is red; #3488 renders it only after the save lands. |
| AC-2 | `aftersign/e2e/shortcut-answer-act-ii-continuation-served.spec.ts` | `refuse shortcut answer restores its Act II opening after reload` | The future regression test must establish the answer with visible taps, reload, and assert the rendered opening; no story-specific test exists yet. |
| AC-3 | `aftersign/e2e/shortcut-answer-act-ii-continuation-served.spec.ts` | `Act II opening retains the answer that selected it` | The future regression test must assert the durable answer only after driving visible controls; no story-specific test exists yet. |

## Risks

- A test that mutates `window.__game` would not establish player reachability; each mapped test must use pointer taps on visible controls and use `window.__game` only to assert persisted state.
- The transition must not render before persistence completes, or reload can return the player to the ending card.
- The opening branch must continue to take precedence over `episodeTwoActOneEnded`, otherwise restored Act II state can be hidden by the ending card.
