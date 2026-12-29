# Spec — #3726 Transition feedback and episode headers

**Story:** #3726 · **Epic:** #3646 · **Research:** [docs/research/3726-transition-feedback-episode-headers.md](../research/3726-transition-feedback-episode-headers.md)

## Problem

A player can tap a slow story-transition control without an immediate visible acknowledgement, and act headers must make the active episode unambiguous.

## Behaviour

On the served 390×844 page, tapping **Continue to Act II** or **Carry the name to the Bell Archive** immediately changes that visible control to a busy state and prevents another transition until the transition resolves. Every rendered Episode 1 and Episode 2 act screen identifies its episode and act in its header.

## Acceptance criteria

- AC-1: WHEN the player taps the visible **Continue to Act II** control, THE served AFTERSIGN page SHALL show a disabled, busy **Opening Act II…** control before the Act II opening renders.
- AC-2: WHEN the player taps the visible **Carry the name to the Bell Archive** control, THE served AFTERSIGN page SHALL show a disabled, busy **Opening Bell Archive…** control before the Bell Archive scene renders.
- AC-3: WHEN an Episode 1 or Episode 2 act screen renders, THE served AFTERSIGN page SHALL show an episode-qualified act header.

## Out of scope

- Changing story choices, save payloads, or destination-scene copy.
- New transition controls or feedback unrelated to the two named controls.
- Visual redesign beyond the existing control busy state and episode-qualified headers.

## References

- Research: [docs/research/3726-transition-feedback-episode-headers.md](../research/3726-transition-feedback-episode-headers.md)
- Architecture: [docs/plan/architecture/README.md#client-components](../plan/architecture/README.md#client-components)

## Constitution check

- C1: pass — the scope is limited to AFTERSIGN controls and headers.
- C2: pass — AC-1 and AC-2 require taps on the named visible controls at the served phone surface; state is assertion-only.
- C3: n/a — this documentation stage maps each AC to the build-stage test that must be written red on main before the #3726 runtime implementation.
- C4: pass — this docs-only stage defines the served-surface outcome for the #3726 build work; it ships no runtime claim.
- C5: pass — the scope changes no memory or player-history copy.
- C6: pass — this spec follows the research → spec → design document sequence and uses EARS criteria.
- C7: pass — each outcome is checkable by served-page automation at 390×844.
- C8: pass — the scope is limited to the two named controls and act headers.
