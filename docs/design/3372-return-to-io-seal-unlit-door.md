# Design — #3372 Return to Io, seal, and Unlit Door choices

**Story:** #3372 · **Spec:** [Return to Io, seal, and Unlit Door choices](../specs/3372-return-to-io-seal-unlit-door.md) · **Architecture:** [AFTERSIGN at a glance](../plan/architecture/README.md#aftersign-at-a-glance)

## Components

| AC | Owner | Build change |
|---|---|---|
| AC-1 / AC-2 | `aftersign/main.js` delivery beat owner | Keep `packet-delivered` stable until the visible **Return to Io** control receives a player tap; preserve the existing served route as a regression witness. |
| AC-3 | `aftersign/main.js` `packet-offered` render and `aftersign/src/packetChoiceAffordance.js` | Render one visible seal explanation before the packet action. |
| AC-4 | `aftersign/main.js` packet control render and `applyButtonCopy`; `docs/specs/3210-niko-identity-and-current-controls.md` | Label the sealed action **Keep the seal** and render `Red tag — Saint Orra · Keep the seal` after its tap. Replace #3210's incompatible `seal intact`-only criterion and witness in the same build PR. |
| AC-5 | `aftersign/src/maudBellArchive.js` door-choice loop | Give each `.maud-bell-archive__door-consequence` a computed size of at least 14px. |

```mermaid
flowchart LR
  P[Player] --> R[Visible Return to Io control]
  R --> M[main.js beat transition]
  P --> K[Visible Keep the seal control]
  K --> C[main.js receipt copy]
  M --> O[packet-offered explanation]
  M --> D[maudBellArchive.js door consequences]
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant UI as Served page at 390x844
  participant M as main.js
  participant B as maudBellArchive.js
  P->>UI: tap Return to Io
  UI->>M: visible-control event
  M-->>UI: next scene
  P->>UI: tap Keep the seal
  UI->>M: packet action
  M-->>UI: Red tag — Saint Orra · Keep the seal
  M->>UI: packet-offered seal explanation
  B-->>UI: Unlit Door consequences at least 14px
```

## Data

No new save fields or persistence behavior. The existing beat transition, packet seal fact, and `story.doorChoice` retain their current meanings. The receipt is presentation copy derived from the visible action, not a new durable fact.

## Test map

| AC | Test file | Test name | Fails on main because |
|---|---|---|---|
| AC-1 | `aftersign/e2e/return-to-io-manual-advance.playtest.spec.ts` | `holds Return to Io until its visible control is tapped` | The test must hold the delivery beat and assert the visible control remains enabled before tapping it. |
| AC-2 | `aftersign/e2e/return-to-io-manual-advance.playtest.spec.ts` | `advances from Return to Io through a visible phone tap` | The test must prove the scene changes only after the control tap. |
| AC-3 | `aftersign/e2e/niko-identity-and-current-controls.playtest.spec.ts` | `first packet screen explains the seal before its action` | The named served witness must assert the explanation on the first packet screen. |
| AC-4 | `aftersign/e2e/niko-identity-and-current-controls.playtest.spec.ts` | `receipt names the visible Keep the seal action` | Main's current receipt contract is `seal intact` and excludes choice wording, so it cannot satisfy the specified receipt. |
| AC-5 | `aftersign/e2e/niko-identity-and-current-controls.playtest.spec.ts` | `Unlit Door option explanations are at least 14px` | The existing served witness is retained or strengthened to check the minimum computed size. |

## Risks

- The planned receipt conflicts with #3210's current `seal intact`-only AC-3. The build PR must update that spec, its design test map, and its served assertion atomically; changing only runtime copy would leave contradictory documentation and tests.
- Tests must tap visible controls rather than mutate state through `window.__game`; state inspection remains assertion-only.
- The delivery beat must not be made timer-driven while preserving the Return-to-Io transition.
