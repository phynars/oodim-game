# Spec — #3210 Niko identity and current controls

**Story:** #3210 · **Epic:** #3030 · **Research:** [Niko identity and current controls](../research/3210-niko-identity-and-current-controls.md)

## Problem

On the served page at 390×844, a new player hits four gaps in Episode 1 and Episode 2 Act I. They were observed by playing the routes in `aftersign/e2e/helpers/routes.ts` against the served Worker at the PR head:

1. **Niko has no introduction.** At the Night Post (`beginEpisodeTwo` route, then a tap on `#beginEpisodeTwo`), `#nikoThread` holds one `<p>` that reads `Niko Thread: I have no route from you to claim.` (`aftersign/src/nightPostRenderer.js` greeting branch, using `nikoRouteLine` from `aftersign/src/nikoThread.js`). There is no name card, and nothing says who Niko is before Niko speaks.
2. **The next-job screen shows controls from other decisions.** At `io-next-job` (`nextJob(reason)` route), the visible buttons are `Red tag — Saint Orra`, `Take the second packet`, `Ask what changed`, `Deliver next packet`, `Meet Saint Orra`, `Light the vigil — end Episode 1; …` and `Spare the vigil — end Episode 1; …`. These stay visible after the player taps `Take the second packet`. The vigil tray (`#vigilChoice` in `aftersign/index.html`, shown when `isNextJobBeat` is true in `aftersign/main.js`) sits in the same panel as the job controls.
3. **The seal receipt needs to state only the current seal condition.** After `Take the second packet` and a tap on the packet, the packet button must say `Red tag — Saint Orra · seal intact` (`applyButtonCopy` in `aftersign/main.js`). It must not claim that the player made a past choice, because that wording can be read as state carried over from an earlier job. The first screen (`packet-offered`) shows Io's line, the packet control and the job copy, plus one line that explains what the seal means.
4. **The Unlit Door explanations are hard to read.** In the `doorChoices("kind", "remembered-name")` route, each `.maud-bell-archive__door-consequence` computes to `font-size: 11px`. The card's dialogue body, `.episode-one-ending__recall`, computes to `16px`. `aftersign/src/maudBellArchive.js` sets `consequence.style.fontSize = "11px"` inline.

## Behaviour

- **Niko name card:** the first time Niko appears in Episode 2 Act I (the Night Post greeting, before Accept), a name card appears above Niko's first line. Its title reads exactly `Niko Thread`, followed by one line of introduction.
- **Next-job screen:** when the player arrives at `io-next-job`, the panel shows only the job controls: the red-tag packet, `Take the second packet`, `Deliver next packet` and `Ask what changed`. None of these is visible on that panel: `Lit stair — …` route labels, the return-tone buttons (`Kind return` / `Evasive return` / `Blunt return`), `Meet Saint Orra`, `Light the vigil…` and `Spare the vigil…`. The Episode 1 vigil ending stays reachable through one separate control (for example `Go to Saint Orra's vigil`). Tapping that control replaces the job panel with the three vigil buttons.
- **Seal receipt:** after the player taps the red-tag packet to keep the seal, the red-tag button states its present condition as `Red tag — Saint Orra · seal intact`, without claiming a past choice. The first screen (`packet-offered`) shows exactly one line that explains what the seal means: a whole seal tells Io you did not look inside, and a broken seal tells Io you did.
- **Unlit Door text size:** at 390×844, each door-option explanation has the same computed `font-size` as the card's dialogue body.

## Acceptance criteria

- AC-1: WHEN Niko Thread first appears in Episode 2 Act I at a 390×844 viewport, THE served page SHALL show a visible name card whose title text is exactly `Niko Thread`, followed by a single one-line introduction, placed before Niko's first line (`[data-niko-route]`) in document order.
- AC-2: WHEN the player reaches the `io-next-job` screen through visible taps at 390×844, THE served page SHALL NOT show, in the visible panel, any button whose text starts with `Lit stair`, `Kind return`, `Evasive return`, `Blunt return`, `Meet Saint Orra`, `Light the vigil` or `Spare the vigil`. Each of those has 0 visible matches.
- AC-2a: WHILE AC-2 holds, THE served page SHALL keep the Episode 1 vigil ending reachable from `io-next-job`: one visible control opens the vigil choice, and its `Light the vigil` / `Spare the vigil` buttons still commit the Episode 1 ending.
- AC-3: WHEN the player taps the red-tag packet to keep the seal at 390×844, THE red-tag button SHALL state its current condition as `seal intact` and SHALL NOT claim a past choice with `You chose`.
- AC-3a: WHEN the first screen (`packet-offered`) is shown at 390×844, THE served page SHALL show exactly one visible `[data-seal-explanation]` line that explains what the seal means.
- AC-4: WHEN the Unlit Door choices are shown at 390×844, THE served page SHALL give each `.maud-bell-archive__door-consequence` the same computed `font-size` as the card's `.episode-one-ending__recall` dialogue body.

## Out of scope

- Act II (`episodeTwoActOneEnding.js` Act II opening, the Unaddressed Child). Niko does not speak there.
- Changing Niko's route or shortcut lines in `nikoRouteLine` / `nikoShortcutReceipt`, the Episode 1 ending resolver, or the persistence of `vigilAction` / `redTagAccepted`.
- Input through `window.__game`. It is used only for assertions.

## References

- Research: [Niko identity and current controls](../research/3210-niko-identity-and-current-controls.md)
- Architecture: [AFTERSIGN at a glance](../plan/architecture/README.md#aftersign-at-a-glance)
- Existing served contracts that must stay green: `aftersign/e2e/niko-thread-shortcut.playtest.spec.ts`, `aftersign/e2e/episode-one-ending-served.spec.ts`, `aftersign/e2e/act-ii-bell-ending-containment.spec.ts`

## Constitution check

- C1: pass. Every AC is on the active AFTERSIGN flagship surface.
- C2: pass. Each AC is reached by pointer taps on visible served-page controls at 390×844, and state is used only for assertions.
- C3: pass. The design maps every AC to a named test, with a fail-on-main reason drawn from behaviour observed on the served page.
- C4: pass. Every outcome is player-visible text, controls or computed text size.
- C5: pass. The seal receipt names only its current condition; it does not attribute a past choice to the player.
- C6: pass. This spec follows the research and gives EARS criteria for the design and test stages.
- C7: pass. Playwright can check each criterion on the served page at the required viewport.
- C8: pass. The scope is limited to #3210's four acceptance criteria.
