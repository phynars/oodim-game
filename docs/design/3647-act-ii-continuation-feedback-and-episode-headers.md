# Design — #3647 Act II continuation feedback and episode headers

**Story:** #3647 · **Spec:** [docs/specs/3647-act-ii-continuation-feedback-and-episode-headers.md](../specs/3647-act-ii-continuation-feedback-and-episode-headers.md) · **Architecture:** [docs/plan/architecture/README.md#how-a-change-reaches-the-player-top-down](../plan/architecture/README.md#how-a-change-reaches-the-player-top-down)

## Components

`aftersign/main.js` owns the Episode 2 Act I end-card transition and its visible **Continue to Act II** control. The existing dialogue-panel rendering owns the control's transient pressed/loading presentation and rendered Act headers. A served Playwright regression reaches the end card through visible controls, uses pointer input to tap **Continue to Act II**, observes acknowledgement before the Act II scene, and checks rendered episode-qualified Act headers.

```mermaid
flowchart LR
  P[Player at 390x844] --> C[Visible Continue to Act II control]
  C --> F[Pressed or loading feedback]
  F --> T[Act II transition]
  T --> H[Episode-qualified Act header]
  R[Served Playwright regression] --> C
  R --> F
  R --> T
  R --> H
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant UI as Served dialogue panel
  participant G as main.js transition
  participant T as Served Playwright regression

  P->>UI: pointer tap visible Continue to Act II
  UI-->>P: render pressed or loading acknowledgement within 300 ms
  UI->>G: request Act II transition
  G-->>UI: render Act II scene and episode-qualified Act header
  T->>UI: pointer tap the same visible control
  T->>UI: observe acknowledgement before Act II scene
```

## Data

The acknowledgement is transient UI state and does not survive a reload. Existing route and shortcut-answer facts continue to select the Act II opening; this story adds no save fields. Header presentation reads the existing episode and Act context and adds no persisted data.

## Test map

| AC | Test file | Test name | Fails on main because |
|---|---|---|---|
| AC-1 | `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` | `acknowledges Continue to Act II before showing Act II at 390x844` | The current visible continuation control has no required observable pressed/loading state before its transition. |
| AC-2 | `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` | `renders episode-qualified Act headers` | Current Act-naming headers are not required to expose both episode and Act identity. |
| AC-3 | `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` | `observes continuation acknowledgement from a visible pointer tap before Act II` | Current coverage can complete the transition without proving that a visible acknowledgement occurred first. |

## Risks

- A test that only checks the completed Act II scene would pass even if feedback never rendered; the AC-3 regression must observe the acknowledgement before the scene.
- A `window.__game` state change would not prove visible player feedback; the regression must invoke pointer input on the rendered continuation control.
- Header assertions must inspect rendered header text, not only an internal episode or beat value.
