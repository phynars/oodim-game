# Spec — #3372 Return to Io, seal, and Unlit Door choices

**Story:** #3372 · **Epic:** #3030 · **Research:** [Return to Io, seal, and Unlit Door choices](../research/3372-return-to-io-seal-unlit-door.md)

## Problem

The player must be able to attribute the transition from the delivery beat to a visible **Return to Io** tap. The packet and Unlit Door screens must explain their choices before the player commits. The seal receipt also needs a product decision: #3210 currently requires the red tag to say only `seal intact` and not `You chose`, while this story requires the receipt to identify the selected seal choice in the words of its visible control.

## Behaviour

- At `packet-delivered`, **Return to Io** remains visible and enabled; no timer changes the beat. A player taps that control to reach the next scene.
- The first `packet-offered` screen explains the meaning of an intact and broken seal before the packet control can be chosen.
- **Receipt resolution required before build:** rename the player-visible sealed packet action to **Keep the seal** and, after its tap, show `Red tag — Saint Orra · Keep the seal`. This names the action actually taken and matches its control. The build work must update #3210 AC-3 and its served witness in the same change, replacing the incompatible `seal intact`-only contract.
- At `door-choice`, every Unlit Door option displays its consequence in text at least 14px on a 390×844 viewport.

## Acceptance criteria

- AC-1: WHILE the `packet-delivered` beat shows the **Return to Io** control, THE served page SHALL keep that visible control enabled and SHALL NOT advance the scene without its tap.
- AC-2: WHEN the player taps the visible **Return to Io** control at a 390×844 viewport, THE served page SHALL advance to the next scene as a result of that tap.
- AC-3: WHEN the first `packet-offered` screen is shown, THE served page SHALL show visible text explaining that an intact seal tells Io the player did not look inside and a broken seal tells Io the player did.
- AC-4: WHEN the player taps the visible **Keep the seal** control, THE red-tag receipt SHALL state `Red tag — Saint Orra · Keep the seal`.
- AC-5: WHEN the Unlit Door options are shown at a 390×844 viewport, THE served page SHALL render each option explanation at a computed font size of at least 14px.

## Out of scope

- Changing packet, route, door-choice, or save persistence semantics.
- New timed progression, controls outside the named beats, or `window.__game` input.
- Changing the #3210 Niko and next-job control outcomes other than replacing its incompatible seal-receipt contract as part of this story's build.

## References

- Research: [Return to Io, seal, and Unlit Door choices](../research/3372-return-to-io-seal-unlit-door.md)
- Architecture: [AFTERSIGN at a glance](../plan/architecture/README.md#aftersign-at-a-glance)
- Related contract to update during build: [#3210 spec](3210-niko-identity-and-current-controls.md#acceptance-criteria)

## Constitution check

- C1: pass. All outcomes are on the active AFTERSIGN flagship.
- C2: pass. The build tests use pointer taps on visible controls at 390×844; `window.__game` is assertions-only.
- C3: pass. The design maps every AC to a named served-page test that must fail before its build change.
- C4: pass. Each outcome is visible on the served page; this docs-only planning change names the consuming build work.
- C5: pass. The receipt says exactly which visible seal action the player took.
- C6: pass. This spec follows the research and provides EARS criteria for the design and build stages.
- C7: pass. Playwright can check every criterion on the served page at the stated viewport.
- C8: pass. Scope is limited to the return, seal explanation/receipt, and Unlit Door explanation outcomes.
