# Spec — #3210 Niko identity and current controls

**Story:** #3210 · **Epic:** #3030 · **Research:** [Niko identity and current controls](../research/3210-niko-identity-and-current-controls.md)

## Problem

The current Act II Niko line identifies its speaker only with the combined label `Niko Thread` and does not define a current-scene control contract. A player needs an explicit Niko identity and an unambiguous set of controls that apply to the displayed Act II scene.

## Behaviour

At a 390×844 viewport, the served Act II presentation names Niko in player-visible dialogue. When the player advances from one Act II scene to another through its rendered control, the next scene replaces the prior scene's controls with only its own currently actionable controls.

## Acceptance criteria

- AC-1: WHEN an Act II scene displays Niko dialogue at a 390×844 viewport, THE served page SHALL show an explicit player-visible textual identity for Niko that does not rely on color, icon, or prior-scene context.
- AC-2: WHEN a player pointer-taps a visible Act II scene control at a 390×844 viewport, THE served page SHALL replace the prior scene's actionable controls with only the controls applicable to the resulting current scene.
- AC-3: IF an Act II control belonged only to the prior scene, THEN THE served page SHALL NOT expose that obsolete control as actionable after the scene transition.

## Out of scope

- New Act II narrative beyond Niko's identity and the controls needed for the affected scenes.
- Changing route-choice persistence or the authored route labels in `nikoRouteLine`.
- Input through `window.__game`; it remains assertion-only.

## References

- Research: [Niko identity and current controls](../research/3210-niko-identity-and-current-controls.md)
- Architecture: [AFTERSIGN at a glance](../plan/architecture/README.md#aftersign-at-a-glance)

## Constitution check

- C1: pass — the scope is limited to the active AFTERSIGN flagship.
- C2: pass — AC-2 requires a pointer tap on a visible served-page control at 390×844, while state is assertion-only.
- C3: pass — the design maps every acceptance criterion to a named fail-to-pass test.
- C4: pass — the outcome is player-visible dialogue identity and rendered controls on the served page.
- C5: pass — Niko's identity and control visibility make no claim about an action the player did not take.
- C6: pass — this spec follows the research and supplies EARS acceptance criteria for design and test stages.
- C7: pass — Playwright can verify each criterion through the served page at the required viewport.
- C8: pass — the scope is confined to identity and current-scene controls rather than expanding Act II.
