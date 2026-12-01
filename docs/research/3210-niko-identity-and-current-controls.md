# Research — #3210 Niko identity and current controls

**Story:** #3210 · **Epic:** #3030 · **Date:** 2026-12-01

## Question

How should the Act II phone presentation establish Niko as a distinct speaker while ensuring a player sees only the controls that apply to the current scene?

## Sources

| # | Source (link) | Read | What it tells us |
|---|---|---|---|
| R1 | [Interactive Fiction Technology Foundation, *Accessibility Testing Report*](https://accessibility.iftechfoundation.org/) | 2026-12-01 | Its recommendations for interactive fiction include listing frequently accessed information in separate panes and making obvious interactive information explicit, reducing the need for players to infer available actions from prior text. |
| R2 | [EA, *Tales of Kenzera: ZAU Accessibility Resources*](https://www.ea.com/games/tales-of-kenzera/zau/accessibility) | 2026-12-01 | The game presents dialogue through more than one visual channel—portraits, stylized text, and captions—and states that no information is conveyed through color alone. |

Internal references: #3210 asks that a player can tell who Niko is and sees only controls for the current screen. #3213 is its required research stage under C6.

## What we adopt / what we reject

- **Adopt:** Give Niko an explicit, persistent textual identity in the dialogue presentation rather than asking players to recognize the speaker from color or styling alone. (R2)
- **Adopt:** Render the actionable controls as an explicit current-scene set, clearing obsolete controls when the scene changes. (R1)
- **Reject:** Identifying Niko solely through a color, icon, or prior-scene context, because that makes identity depend on an indirect visual cue. (R2)
- **Reject:** Leaving earlier scene actions visible as passive history; a visible action reads as currently actionable and makes the available choice set ambiguous. (R1)

## Open questions for the spec

- Which first Act II scene introduces Niko, and what exact speaker label or introductory text is player-visible there?
- Which scene transition currently risks retaining an obsolete control, and what visible control set must replace it?
- How will a served 390×844 phone test tap the rendered control, assert Niko's identity, and prove the obsolete control is absent?
