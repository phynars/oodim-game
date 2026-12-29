# Design — #3726 Transition feedback and episode headers

**Story:** #3726 · **Spec:** [docs/specs/3726-transition-feedback-episode-headers.md](../specs/3726-transition-feedback-episode-headers.md) · **Architecture:** [docs/plan/architecture/README.md#client-components](../plan/architecture/README.md#client-components)

## Components

`episodeTwoActOneEnding.js` owns the Episode 2 continuation control and its pending state. `terminalEndingRenderer.js` owns the Bell Archive handoff control and its pending state. The act renderers own the visible episode-qualified headers.

```mermaid
flowchart LR
  P[Player] --> C[Visible transition control]
  C --> B[Busy disabled control]
  B --> R[Transition renderer]
  R --> H[Episode-qualified act header]
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant UI as Visible control
  participant R as Transition renderer
  participant S as Save and scene transition
  P->>UI: tap Continue to Act II or Carry the name
  UI->>UI: disable and show busy copy
  UI->>R: start transition
  R->>S: persist and render destination
  S-->>UI: replace with destination act screen and header
```

## Data

The busy state is transient DOM state: `disabled`, `aria-busy`, and a pending data attribute. It is not saved and does not survive reload. Episode and act header copy is rendered presentation state, not a save field.

## Test map

| AC | Test file | Test name | Fails on main because |
|---|---|---|---|
| AC-1 | `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` | `acknowledges Continue to Act II before showing Act II at 390x844` (existing test; build stage must establish red-on-main evidence for the #3726 implementation) | The build-stage evidence must show it fails if the pending control, disabled state, or pre-render ordering is removed. |
| AC-2 | `aftersign/e2e/m4-act-two.playtest.spec.ts` | `shows Bell Archive handoff feedback before the Bell Archive scene` (new build-stage test) | It must fail on main before the runtime implementation when the busy copy, disabled state, or pre-render ordering is absent. |
| AC-3 | `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` | `names Episode 1 in the Bell Archive Act II header` (existing test; build stage must establish red-on-main evidence for the #3726 implementation) | The build-stage evidence must show it fails if the Bell Archive act header omits its Episode 1 qualification. |

## Risks

- A transition that renders synchronously can replace the busy control before it paints; the transition must yield long enough for its visible acknowledgement.
- Restore failures must return the control to its tappable, non-busy copy rather than leave it disabled.
