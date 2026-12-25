# Design — #3647 Act II continuation feedback and episode headers

**Story:** #3647 · **Spec:** [docs/specs/3647-act-ii-continuation-feedback-and-episode-headers.md](../specs/3647-act-ii-continuation-feedback-and-episode-headers.md) · **Architecture:** [docs/plan/architecture/README.md#how-a-change-reaches-the-player-top-down](../plan/architecture/README.md#how-a-change-reaches-the-player-top-down)

## Components

- **Continuation control:** `renderEpisodeTwoActOneEnding` in `aftersign/src/episodeTwoActOneEnding.js` builds the **Continue to Act II** button (`data-episode-two-next-step="act-two-continuation"`). Its click handler sets the pending state first:
  - `data-continuation-state="pending"`
  - `aria-busy="true"`
  - `disabled`
  - label "Opening Act II…"

  It then yields one animation frame before calling `onContinue`, so the pending state paints even when the transition in `aftersign/main.js` is synchronous.
- **Act header:** `aftersign/src/maudBellArchive.js:80` is the only Act-naming header without an episode. Its `"Act II — Bell Archive"` branch becomes `"Episode 1 — Act II — Bell Archive"`. The Episode 2 headers at `episodeTwoActOneEnding.js:144`, `:208`, `:222` and `:294` already name their episode and stay unchanged.
- **Regression:** a served Playwright spec reaches the Act I end card through visible controls, taps **Continue to Act II** by pointer input, and observes the pending state before the Act II scene. A second test plays to the Bell Archive ending and checks the rendered header.

```mermaid
flowchart LR
  P[Player at 390x844] --> C[Visible Continue to Act II control]
  C --> F["Pending state: Opening Act II…, aria-busy"]
  F --> T[Act II transition after one frame]
  B[Episode 1 Bell Archive ending] --> H["Header: Episode 1 — Act II — Bell Archive"]
  R[Served Playwright regression] --> C
  R --> F
  R --> T
  R --> H
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant UI as Act I end card
  participant G as main.js transition
  participant T as Served Playwright regression

  P->>UI: pointer tap visible Continue to Act II
  UI-->>P: data-continuation-state=pending, "Opening Act II…" (same frame)
  UI->>G: onContinue() after requestAnimationFrame
  G-->>UI: render [data-continuation="episode-two-act-two-opening"]
  T->>UI: pointer tap the same visible control
  T->>UI: observe pending state before the Act II scene
```

## Data

The pending state is transient DOM state and does not survive a reload. Existing route and shortcut-answer facts still select the Act II opening, and this story adds no save fields. The header change is static copy: it adds no persisted data and needs no migration.

## Test map

| AC | Test file | Test name | Fails on main because |
|---|---|---|---|
| AC-1 | `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` | `acknowledges Continue to Act II before showing Act II at 390x844` | On main the button's click handler only calls `onContinue` (`episodeTwoActOneEnding.js`, `renderEpisodeTwoActOneEnding`). No `data-continuation-state="pending"`, `aria-busy` or "Opening Act II…" label is ever rendered. |
| AC-2 | `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` | `names Episode 1 in the Bell Archive Act II header` | On main `maudBellArchive.js:80` renders "Act II — Bell Archive". An exact-text assertion for "Episode 1 — Act II — Bell Archive" fails. |
| AC-3 | `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` | `observes continuation acknowledgement from a visible pointer tap before Act II` | On main the pending selector never matches, so the assertion that it appears before `[data-continuation="episode-two-act-two-opening"]` fails. |

## Risks

- A test that only checks the completed Act II scene would pass even if feedback never rendered. AC-3 must assert the pending selector first, then the scene.
- If `onContinue` ran in the same task as the click, the card could be replaced before the pending state paints. The one-frame yield exists to prevent that.
- A `window.__game` state change does not prove visible player feedback. The regression must use pointer input on the rendered control.
- The AC-2 assertion must check the exact rendered header text. The existing `toContainText("Act II — Bell Archive")` checks in `maud-bell-archive-fresh-context.spec.ts` and `durable-act-ii-ending.spec.ts` still pass, so they would not catch a regression.
