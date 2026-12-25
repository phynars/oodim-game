# Design — #3649 Unaddressed Child call and Episode 2 recall

**Story:** #3649 · **Spec:** [docs/specs/3649-unaddressed-child-call-recall.md](../specs/3649-unaddressed-child-call-recall.md) · **Architecture:** [docs/plan/architecture/README.md#client-components](../plan/architecture/README.md#client-components)

## Components

The implementation must add an Act III call presentation, a durable call-answer fact in the authoritative slot save, and an Episode 2 end-card formatter. The renderer exposes the Follow and Decline controls; the save boundary validates and restores the selected value; the end-card formatter receives only stored first-door, call-answer, and delivery facts.

```mermaid
flowchart LR
  P[Player at 390x844] --> C[Act III call controls: Follow or Decline]
  C --> R[AFTERSIGN renderer and beat controller]
  R --> S[Authoritative slot save: call answer]
  S --> L[Episode 2 restore]
  R --> E[Episode 2 end-card formatter]
  L --> E
  E --> V[Visible recall of stored facts only]
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant UI as Served call controls
  participant G as AFTERSIGN beat controller
  participant S as Authoritative slot save
  participant E as Episode 2 end card

  G->>UI: render Follow and Decline
  P->>UI: tap Follow or Decline
  UI->>G: selected call answer
  G->>S: persist validated call answer
  G->>E: render first-door, call-answer, and delivery facts
  P->>UI: reopen same slot in fresh context
  S-->>G: stored facts
  G->>E: reconstruct the same recorded recall
```

## Data

The implementation introduces a validated call-answer value with two choices, `follow` and `decline`, in authoritative story state. It is independent from the existing first-door choice and delivery outcome. The Episode 2 formatter must omit unavailable facts rather than supply defaults or derive motives/outcomes.

## Test map

| AC | Test file | Test name | Fails on main because |
|---|---|---|---|
| AC-1 | Planned: `aftersign/e2e/unaddressed-child-call-recall.spec.ts` | `shows visible Follow and Decline controls for the Unaddressed Child call at 390x844` | Unverified: this test does not exist in this docs-only change. |
| AC-2 | Planned: `aftersign/e2e/unaddressed-child-call-recall.spec.ts` | `persists each visibly tapped Unaddressed Child call answer separately from first-door and delivery facts` | Unverified: this test does not exist in this docs-only change. |
| AC-3 | Planned: `aftersign/e2e/unaddressed-child-call-recall.spec.ts` | `recalls stored first-door, call-answer, and delivery facts on the Episode 2 end card` | Unverified: this test does not exist in this docs-only change. |
| AC-4 | Planned: `aftersign/e2e/unaddressed-child-call-recall.spec.ts` | `restores the recorded Unaddressed Child call answer on the Episode 2 end card in a fresh browser context` | Unverified: this test does not exist in this docs-only change. |
| AC-5 | Planned: `aftersign/e2e/unaddressed-child-call-recall.spec.ts` | `does not invent a call answer, motive, or delivery outcome when a recalled fact is absent` | Unverified: this test does not exist in this docs-only change. |

## Risks

- Tests must tap rendered Follow or Decline controls; they cannot create the answer through `window.__game` or another harness hook.
- Tests must assert stored-fact copy, not a causal explanation that the save does not encode.
- Exact runtime module names remain implementation work; this design deliberately describes ownership boundaries rather than inventing unverified symbols.
