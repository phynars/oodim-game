# Design — #3753 Episode 2 acknowledgement and delivery outcome

**Story:** #3753 · **Spec:** [docs/specs/3753-episode-two-acknowledgement.md](../specs/3753-episode-two-acknowledgement.md) · **Architecture:** [docs/plan/architecture/README.md#how-a-change-reaches-the-player-top-down](../plan/architecture/README.md#how-a-change-reaches-the-player-top-down)

## Components

The served dialogue panel owns the visible acknowledgement, delivery-specific outcome, and continuation control. The Episode 2 beat owner supplies the selected Child answer and confirmed delivery. The existing Playwright replay drives only rendered controls and observes panel content.

```mermaid
flowchart LR
  P[Player] --> C[Visible Child-answer control]
  C --> B[Episode 2 beat owner]
  B --> D[Dialogue panel]
  B --> O[Delivery outcome]
  D --> A[Answer-specific acknowledgement]
  O --> D
  D --> N[Visible next-beat control]
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant C as Visible Child-answer control
  participant B as Episode 2 beat owner
  participant D as Dialogue panel
  P->>C: tap Follow or decline answer
  C->>B: selected answer
  B->>D: render selected-answer acknowledgement
  Note over D: visible within 300 ms
  B->>D: render named delivery outcome
  D-->>P: in-progress outcome and next-beat control
  P->>D: tap visible continuation control
```

## Data

The design reads the existing Episode 2 selected-answer and delivery outcome facts. It does not add or alter a save field, persistence request, or reload contract.

## Test map

| AC | Planned test file | Planned test name | Required fail-to-pass evidence |
|---|---|---|---|
| AC-1 | `aftersign/e2e/episode-two-acknowledgement.playtest.spec.ts` (new) | `acknowledges each Child answer within 300 ms after a visible tap` | The build stage must run this new served-control test against main and record its red result before implementation. |
| AC-2 | `aftersign/e2e/episode-two-acknowledgement.playtest.spec.ts` (new) | `names the confirmed delivery in the Episode 2 outcome` | The build stage must run this new served-control test against main and record its red result before implementation. |
| AC-3 | `aftersign/e2e/episode-two-acknowledgement.playtest.spec.ts` (new) | `keeps the Act II outcome in progress with a visible continuation` | The build stage must run this new served-control test against main and record its red result before implementation. |

### Pinned route and selectors

- Route: `actOneEnd("blunt", "archive-decoy", "keep-official-record", niko)` from `aftersign/e2e/helpers/routes.ts`, played with `playRoute(..., { inViewport: true })` at 390×844, once for `niko` = `take` and once for `refuse`. It lands on `[data-ending-id="episode-two-act-one"]`. The spec then taps `[data-episode-two-next-step="act-two-continuation"]` itself. `actTwoEnd` is not used, because it already taps the Child answer under test.
- Answer controls inside `[data-act-two-opening-id="episode-two-act-two-<niko>-opening"]`: "I know where to begin by the quiet door." for `take` and "I don't know." for `refuse`.
- AC-2's expected name on this route is "The Ledger Run" (`ep2-ledger-run`, delivery `ep2-sealed-ledger`, from `aftersign/src/episodeTwoJobs.js`). The other two door jobs follow the spec's mapping table; the build stage covers them with a unit test on the outcome copy and adds no new served route.
- AC-3 is expected to fail on main. The existing `act-i-end-card-act-ii-continuation.playtest.spec.ts` asserts that `[data-act-two-continuation="to-be-continued"]` reads "…No further story is available yet…". The build PR must update that assertion. This design has not run it.

## Evidence status

- This planning diff does not create the proposed Playwright file or run it against main; the current served behavior and its fail-to-pass status remain unverified.
- The referenced research document is an existing input to this stage and is not changed by this diff.

## Risks

- Copy must use the answer and delivery facts that the selected visible route actually records; generic success language would violate C5.
- The 300 ms check must start with a pointer tap on a rendered control, not a `window.__game` input hook, so it remains player-outcome evidence.
