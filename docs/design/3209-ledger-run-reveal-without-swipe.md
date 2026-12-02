# Design — #3209 Newly revealed content after a tap without a phone swipe

**Story:** #3209 · **Spec:** [docs/specs/3209-ledger-run-reveal-without-swipe.md](../specs/3209-ledger-run-reveal-without-swipe.md) · **Architecture:** [docs/plan/architecture/README.md#client-components](../plan/architecture/README.md#client-components)

## Components

The build locates the `.hud .panel` scroller and the first DOM element appended by each Episode 2 control that reveals dialogue or shortcut choices. The job-acceptance path in `aftersign/main.js` continues to use the existing acknowledgement renderer and route-choice rendering; after that path appends content, the panel presentation layer brings the first appended element into the panel viewport. The build enumerates every Episode 2 append-capable control before adding coverage, rather than inferring their runtime behaviour from copy or test names.

```mermaid
flowchart LR
  P[Player at 390×844] --> C[Visible Episode 2 control]
  C --> M[aftersign/main.js beat handler]
  M --> A[Accepted acknowledgement renderer]
  M --> R[Shortcut-choice renderer]
  A --> N[First newly appended panel item]
  R --> N
  N --> S[.hud .panel scroller]
  S --> V[Item visible in panel viewport]
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant UI as Visible Episode 2 control
  participant M as main.js beat handler
  participant R as Acknowledgement and shortcut renderers
  participant S as .hud .panel scroller

  P->>UI: pointer tap
  UI->>M: accept or reveal action
  M->>R: append acknowledgement or choices
  R-->>S: identify first appended element
  S->>S: position element in panel viewport
  S-->>P: show newly revealed content without swipe
```

## Data

No save field, job eligibility, route action, or selection value changes. The presentation behaviour is transient: it operates after an existing Episode 2 control appends content to `.hud .panel` and does not derive or persist any player state. The build must determine append ownership from the actual beat handlers and renderers before it selects reveal paths and selectors.

## Test map

| AC | Test file | Test name | Fails on main because |
|---|---|---|---|
| AC-1 | `aftersign/e2e/ledger-run-reveal-without-swipe.playtest.spec.ts` | `each Episode 2 reveal tap exposes its first appended panel item at phone viewport` | Existing coverage does not establish that every append-capable Episode 2 reveal places its first new item inside the panel viewport. |
| AC-2 | `aftersign/e2e/ledger-run-reveal-without-swipe.playtest.spec.ts` | `Accept The Ledger Run exposes Accepted and shortcut choices without a swipe` | Existing coverage does not establish the required no-swipe geometry after this visible acceptance tap. |
| AC-3 | `aftersign/e2e/ledger-run-reveal-without-swipe.playtest.spec.ts` | `Episode 2 reveal evidence uses visible pointer taps` | Existing coverage does not tie each geometry assertion to player-like pointer activation. |

## Risks

- Scrolling the window rather than `.hud .panel` can make a control appear tested while leaving the appended panel item hidden.
- Selecting controls from copy alone can miss a runtime append path; the build must read the owning beat handlers and renderer before finalizing its enumeration.
- A test that mutates `window.__game` can bypass the player-visible reveal path and does not satisfy the interaction contract.
