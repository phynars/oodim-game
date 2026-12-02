# Design — #3210 Niko identity and current controls

**Story:** #3210 · **Spec:** [Niko identity and current controls](../specs/3210-niko-identity-and-current-controls.md) · **Architecture:** [AFTERSIGN at a glance](../plan/architecture/README.md#aftersign-at-a-glance)

## Components

`aftersign/src/nikoThread.js` owns Niko's authored route and shortcut lines, which already prefix dialogue with `Niko Thread`. `aftersign/main.js` owns the rendered Act II branch through `lineForBeat()`: it resolves the current scene, sends it to the Act II orchestration renderer, and re-renders after a visible control invokes its transition handler. The build must make the Niko identity explicit in the rendered presentation and make each rendered scene's control set the complete actionable set, rather than retaining controls from the prior scene.

```mermaid
flowchart LR
  P[Player] --> C[Visible Act II scene control]
  C --> M[aftersign/main.js lineForBeat]
  M --> O[Act II orchestration renderer]
  N[aftersign/src/nikoThread.js] --> O
  O --> V[Visible Niko identity and current-scene controls]
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant UI as Rendered Act II scene
  participant M as main.js
  participant O as Act II orchestration
  P->>UI: pointer-tap visible current-scene control
  UI->>M: transition handler
  M->>O: resolve and render resulting scene
  O-->>P: show Niko identity and only resulting-scene controls
```

## Data

The story's existing scene beat selects the current Act II scene. This story does not add or change a persistence field: the renderer reads the current beat and replaces the scene-owned control set on transition. Niko's authored identity remains presentation copy supplied by the Niko thread module; route data continues to select its existing authored route line.

## Test map

| AC | Test file | Test name | Fails on main because |
|---|---|---|---|
| AC-1 | `aftersign/e2e/niko-identity-and-current-controls.playtest.spec.ts` | `shows Niko's explicit textual identity in the Act II scene at 390x844` | The served Act II presentation does not yet have a test that establishes an explicit player-visible Niko identity independent of styling or earlier context. |
| AC-2 | `aftersign/e2e/niko-identity-and-current-controls.playtest.spec.ts` | `replaces controls after tapping the visible Act II scene control at 390x844` | Main has no played acceptance test proving that a rendered control transition replaces the actionable control set. |
| AC-3 | `aftersign/e2e/niko-identity-and-current-controls.playtest.spec.ts` | `does not leave the prior Act II control actionable after the visible transition` | Main has no played acceptance test asserting that the prior scene's control is absent after transition. |

## Risks

- A test that mutates scene state through `window.__game` would not prove the player-visible transition required by AC-2; the test must pointer-tap the rendered control.
- A Niko label conveyed solely by styling would not meet AC-1; the rendered text must identify Niko.
- Rendering a new control without removing the previous scene's DOM control would leave the available action set ambiguous; AC-3 catches that state.
