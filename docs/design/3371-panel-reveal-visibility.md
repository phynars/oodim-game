# Design — #3371 Panel reveal visibility

**Story:** #3371 · **Spec:** [docs/specs/3371-panel-reveal-visibility.md](../specs/3371-panel-reveal-visibility.md) · **Architecture:** [docs/plan/architecture/README.md#client-components](../plan/architecture/README.md#client-components)

## Components

The planned build inspects `aftersign/main.js` beat handlers that respond to visible panel controls and the dialogue-panel presentation that owns the `.hud .panel` viewport. It identifies the first element appended by each reveal path and, after the existing renderer appends it, uses that element to position the panel viewport with the smallest necessary movement. It does not change story facts or persistence.

```mermaid
flowchart LR
  P[Player at 390×844] --> C[Visible panel control]
  C --> M[aftersign/main.js beat handler]
  M --> R[Existing dialogue or choice renderer]
  R --> N[First newly appended panel item]
  N --> S[.hud .panel viewport]
  S --> V[New item visible without swipe]
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant UI as Visible panel control
  participant M as main.js beat handler
  participant R as Existing renderer
  participant S as .hud .panel viewport

  P->>UI: pointer tap
  UI->>M: existing reveal action
  M->>R: append acknowledgement, dialogue, or choices
  R-->>S: identify first appended item
  S->>S: minimally expose item
  S-->>P: revealed content is visible without swipe
```

## Data

No save fields, story eligibility, choice values, or persistence behaviour change. The reveal is transient presentation behavior after an existing renderer appends an element to `.hud .panel`.

## Test map

These are planned build-stage tests; this documentation-only change does not add or run them.

| AC | Planned test file | Planned test name | Expected failure on main before the build |
|---|---|---|---|
| AC-1 | `aftersign/e2e/panel-reveal-visibility.playtest.spec.ts` | `each panel reveal tap exposes its first appended item at phone viewport` | No regression establishes visibility for every append-capable panel reveal. |
| AC-2 | `aftersign/e2e/panel-reveal-visibility.playtest.spec.ts` | `a panel reveal exposes its acknowledgement and choices without a swipe` | No regression establishes the no-swipe geometry after a visible reveal tap. |
| AC-3 | `aftersign/e2e/panel-reveal-visibility.playtest.spec.ts` | `panel reveal evidence uses visible pointer taps` | No regression ties each geometry assertion to player-like pointer activation. |

## Risks

- Window scrolling can appear to satisfy a test while leaving the panel-local item hidden.
- Copy or test names cannot establish which handlers append runtime content; the build must inspect the owning handlers and renderers before enumerating reveal paths.
- Injecting state through `window.__game` bypasses the player-visible path and does not satisfy the interaction contract.
