# Design — #3371 Panel reveal visibility

**Story:** #3371 · **Spec:** [docs/specs/3371-panel-reveal-visibility.md](../specs/3371-panel-reveal-visibility.md) · **Architecture:** [docs/plan/architecture/README.md#client-components](../plan/architecture/README.md#client-components)

## Components

The build keeps `aftersign/main.js` as the owner of each visible beat transition. After a panel control appends an acknowledgement or choices, the panel presentation code identifies the first appended element and positions it in the existing `.hud .panel` scroller. The served Playwright path taps rendered controls and checks panel-relative visibility; it does not mutate story state or automate a swipe.

```mermaid
flowchart LR
  P[Player at 390×844] --> C[Visible panel control]
  C --> M[aftersign/main.js beat handler]
  M --> R[Panel acknowledgement or choice renderer]
  R --> N[First newly revealed panel element]
  N --> S[.hud .panel scroller]
  S --> V[Element fully visible in panel viewport]
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant UI as Visible panel control
  participant M as main.js beat handler
  participant R as Panel renderer
  participant S as .hud .panel scroller

  P->>UI: pointer tap
  UI->>M: existing action
  M->>R: append acknowledgement or choices
  R->>S: identify first newly revealed element
  S->>S: scroll minimally to expose element
  S-->>P: revealed content visible without swipe
```

## Data

No save field or choice value changes. The behaviour is transient presentation after existing panel rendering. The build must identify the actual append paths in the beat handlers and renderers before it chooses targets, rather than inferring them from copy or test names.

## Test map

| AC | Test file | Test name | Fails on main because |
|---|---|---|---|
| AC-1 | `aftersign/e2e/panel-reveal-visibility.playtest.spec.ts` | `Accept The Ledger Run exposes Accepted and shortcut choices at phone viewport` | Main does not establish the no-swipe geometry following this visible acceptance tap. |
| AC-2 | `aftersign/e2e/panel-reveal-visibility.playtest.spec.ts` | `each panel reveal tap exposes its first newly revealed element within one second` | Main does not establish panel-relative visibility for every append-capable reveal. |
| AC-3 | `aftersign/e2e/panel-reveal-visibility.playtest.spec.ts` | `phone path to Act I end card uses visible controls and asserts every reveal` | Main does not connect each reveal assertion to a player-like visible-control tap. |

## Risks

- Scrolling the window instead of `.hud .panel` can leave the newly appended panel element hidden.
- Selecting targets from copy alone can miss a runtime append path; implementation must inspect the owning beat handlers and renderer.
- State injection or swipe automation would bypass the player-visible interaction contract.
