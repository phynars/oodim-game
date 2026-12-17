# Design — #2724 Red tag continuity at Saint Orra

**Delivery issue:** #2741 · **Story:** #2724 · **Spec:** [docs/specs/2724-red-tag-saint-orra.md](../specs/2724-red-tag-saint-orra.md) · **Architecture:** [docs/plan/architecture/README.md](../plan/architecture/README.md)

This design describes the **shipped** flow on main and the one remaining gap. It adds no new state, control or copy.

## Components (shipped)

```mermaid
flowchart LR
  Tap[First tap: Take the second packet / Ask what changed] --> Field[state.player.redTagFirstTap]
  Field --> Save[Slot save / hydrate whitelist]
  Save --> Carry["#carryRedTagToSaintOrra (carry-red-tag-to-saint-orra)"]
  Carry --> Recall["#saintOrraRedTagRecall via saintOrraRecallLine()"]
  Field -->|null| Neutral[Neutral courier line]
```

## Flow (shipped)

```mermaid
sequenceDiagram
  participant P as Player
  participant G as aftersign/main.js
  participant S as Slot save
  P->>G: first tap "Take the second packet" OR "Ask what changed"
  G->>S: state.player.redTagFirstTap = take-second-packet | ask-what-changed (first tap only)
  P->>G: tap "Carry the red tag to Saint Orra"
  G->>G: redTagDeliveredToSaintOrra → render #saintOrraRedTagRecall
  G-->>P: saintOrraRecallLine() for the stored value (neutral if null)
```

## Data (shipped)

| What | Where on main |
|---|---|
| `state.player.redTagFirstTap: "take-second-packet" \| "ask-what-changed" \| null`, initial `null` | `aftersign/main.js:5576` |
| Written on the first tap only | `aftersign/main.js:4462-4463` |
| Restored from the slot; only the two values are accepted | `aftersign/main.js:1230-1233` |
| Carry control `#carryRedTagToSaintOrra`, `data-choice-id="carry-red-tag-to-saint-orra"` | `aftersign/main.js:2563-2572` |
| Recall `#saintOrraRedTagRecall` | `aftersign/main.js:2542-2555` |
| `saintOrraRecallLine()`: took-at-once line, asked-first line, neutral courier line | `aftersign/main.js:2511-2520` |

Orra's line is picked from `redTagFirstTap` alone. The job offer, the delivery id and the packet-outcome memory never choose it.

## Test map

Every test taps the served page at a 390×844 viewport. No test sets `state` directly.

| AC | Status | Covered by |
|---|---|---|
| AC-1 | Carry control. Shipped, passing on main | `aftersign/e2e/episode-one-ending-served.spec.ts:322-364`; `aftersign/e2e/m4-act-two.playtest.spec.ts:118-153` |
| AC-2 | Took-at-once line. Shipped, passing on main | same as AC-1 |
| AC-3 | Asked-first line. Shipped, passing on main | same as AC-1 |
| AC-4 | Reload keeps the tap. Shipped, passing on main (fresh-context reload) | `episode-one-ending-served.spec.ts:322-364` |
| AC-5 | Neutral fallback. Shipped, passing on main (merged #2780) | `episode-one-ending-served.spec.ts:604-622` ("speaks the neutral courier line when the player never made a first tap"). It skips both first taps (`runToEnding(page, "sealed", false)`), carries the tag, asserts the neutral line, and excludes "at once" / "asked what changed". |

No row claims that a test fails on main. AC-1 to AC-5 all pass on main. The AC-5 case is regression protection for code that had already shipped.

## Open question (resolved)

- Can the player reach Saint Orra on the served page with `redTagFirstTap === null`? Yes. The first-tap choice is optional: a player who skips both first-tap buttons still sees the carry control on the ending card. That is how the AC-5 case above reaches the neutral branch with visible taps only, with no legacy slot needed.

## Risks

- Adding a second field or enum (for example under `state.memory`) would fork the source of truth. Reuse `state.player.redTagFirstTap`.
- A parallel spec file would duplicate the existing red-tag cases. Extend `episode-one-ending-served.spec.ts` instead.
