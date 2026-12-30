# Design — #3754 Episode 3 continuation from the Child decision

**Story:** #3754 · **Spec:** [docs/specs/3754-episode-three-child-continuation.md](../specs/3754-episode-three-child-continuation.md) · **Architecture:** [docs/plan/architecture/README.md](../plan/architecture/README.md)

## Components

The Episode 2 finale surface owns the two visible choices. The continuation store records the selected answer. The Episode 3 route selector reads that persisted answer to select a distinct opening scene. The scene renderer presents the chosen opening, including Io's fact-bounded line and route-specific controls.

```mermaid
flowchart LR
  P[Player] --> F[Episode 2 finale controls]
  F --> S[Continuation slot]
  S --> R[Episode 3 route selector]
  R --> SF[Follow opening scene]
  R --> SD[Decline opening scene]
  SF --> V[Served scene renderer]
  SD --> V
  V --> I[Io dialogue and route controls]
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant UI as Served Episode 2 finale
  participant S as Continuation slot
  participant R as Episode 3 route selector
  participant E3 as Episode 3 scene renderer
  P->>UI: tap visible Follow or Decline control
  UI->>S: persist selected answer
  S->>R: restore selected answer
  R->>E3: select matching opening scene id
  E3-->>P: render route-specific text, Io line, and controls
  P->>UI: reload page
  UI->>S: read persisted answer
  S->>R: restore matching Episode 3 opening
```

## Data

The existing Episode 2 continuation slot is the source of truth. It stores one explicit answer: `follow` or `decline`. The Episode 3 route selector maps that answer to one of two distinct scene ids. The same slot is read on reload, so the route selection survives a browser restoration. The implementation must not derive Io's recall from unstored state.

## Test map

| AC | Test file | Test name | Fails on main because |
|---|---|---|---|
| AC-1 | `aftersign/e2e/episode-three-child-continuation.spec.ts` | `shows separate Child follow and decline controls at the Episode 2 finale` | Main lacks the specified Episode 3 continuation contract. |
| AC-2 | `aftersign/e2e/episode-three-child-continuation.spec.ts` | `follows the Child into the follow-specific Episode 3 opening` | Main does not provide the specified follow route and scene contract. |
| AC-3 | `aftersign/e2e/episode-three-child-continuation.spec.ts` | `declines the Child into the decline-specific Episode 3 opening` | Main does not provide the specified decline route and scene contract. |
| AC-4 | `aftersign/e2e/episode-three-child-continuation.spec.ts` | `keeps Io recall bounded to the selected Child answer` | Main does not provide the specified route-specific recall contract. |
| AC-5 | `aftersign/e2e/episode-three-child-continuation.spec.ts` | `restores the selected Episode 3 Child opening after reload` | Main does not provide the specified persistence and restoration contract. |
| AC-6 | `aftersign/e2e/episode-three-child-continuation.spec.ts` | `reaches both Child continuations by visible 390x844 taps` | Main has no specified served, tap-driven coverage for both routes. |

## Risks

- A route can appear correct while sharing a scene id or controls; tests must assert all three route-distinguishing outputs.
- A state-only test could hide inaccessible controls; the served tests must use pointer taps on visible controls at 390×844.
- Io recall can become false if it is based on a default route rather than the persisted answer.
