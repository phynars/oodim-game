# Design — #3210 Niko identity and current controls

**Story:** #3210 · **Spec:** [Niko identity and current controls](../specs/3210-niko-identity-and-current-controls.md) · **Architecture:** [AFTERSIGN at a glance](../plan/architecture/README.md#aftersign-at-a-glance)

## Components

Each AC has its own rendering owner. None of them goes through the Act II renderer. Niko speaks only at the Night Post in Episode 2 Act I. The Act II opening has narration and the Unaddressed Child, but no Niko line.

| AC | Owner | Change |
|---|---|---|
| AC-1 | `aftersign/src/nightPostRenderer.js` (greeting branch, which builds `#nikoThread`), with copy in `aftersign/src/nikoThread.js` | Add an exported `NIKO_NAME_CARD = { name: "Niko Thread", intro: "<one line>" }`. The greeting and accepted branches insert a `[data-niko-name-card]` element (title plus intro `<p>`) before the `[data-niko-route]` line. |
| AC-2 / AC-2a | `aftersign/main.js` (`vigilVisible` block, about line 3213) and `#vigilChoice` in `aftersign/index.html` | Prior art: #3144 kept the tray offered at `io-next-job` (gating it on `delivery.outcome` would hide the ending for good, see the comment at `main.js` ~3208) and gave it its own label, `End Episode 1 at Saint Orra's vigil` (`index.html` ~1486), so it reads as a separate decision. That label does not take the three vigil buttons off the job panel, so AC-2 still fails. This change keeps #3144's always-offered rule and its label, which stays on the collapsed tray next to the opener. At `io-next-job`, `#vigilChoice` stays collapsed and shows one `Go to Saint Orra's vigil` opener. Tapping the opener hides the job controls and shows `Meet Saint Orra` / `Light the vigil` / `Spare the vigil`. The route buttons (`#acknowledgeRouteButton` / `#skipRouteButton` holding return-tone labels) and route-risk labels stay hidden at this beat. |
| AC-3 | `aftersign/main.js` `applyButtonCopy` (red-tag branch) | Label the sealed action **Keep the seal** and use `Red tag — Saint Orra · Keep the seal` after its tap. |
| AC-3a | the `packet-offered` render in `aftersign/main.js`, with copy in `aftersign/src/packetChoiceAffordance.js` | Add `SEAL_EXPLANATION` and render it once as `[data-seal-explanation]` on the first screen. |
| AC-4 | `aftersign/src/maudBellArchive.js` door-choice loop | Remove the inline `fontSize = "11px"` on `.maud-bell-archive__door-consequence` so it inherits or matches `.episode-one-ending__recall`. |

```mermaid
flowchart LR
  P[Player tap] --> NP[nightPostRenderer.js] --> NC["#nikoThread: name card, then route line"]
  P --> M[main.js io-next-job render] --> J[job controls only]
  M --> VO[vigil opener] --> V[vigil buttons]
  P --> AB[main.js applyButtonCopy] --> RT[red tag: seal intact]
  P --> MB[maudBellArchive.js] --> D[door consequences at dialogue size]
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant UI as Served page (390x844)
  participant M as main.js
  P->>UI: tap through Episode 1 to io-next-job
  UI-->>P: job controls only, plus one vigil opener (AC-2)
  P->>UI: tap vigil opener
  UI-->>P: Meet Saint Orra / Light / Spare (AC-2a)
  P->>UI: Take the second packet, then tap the red-tag packet
  M-->>P: "Red tag — Saint Orra · Keep the seal" (AC-3)
  P->>UI: Begin Episode 2
  UI-->>P: Niko name card, then Niko's first line (AC-1)
```

## Data

No persistence field changes. Whether the vigil opener is expanded is transient presentation state. It resets on each `io-next-job` entry and is never saved. `vigilAction`, `redTagAccepted`, `packet.sealed` and `doorChoice` keep their current meaning. The `episodeOneVigilEnd` route in `aftersign/e2e/helpers/routes.ts` gains one `tap` on the vigil opener before `choice(vigil)`, and its checkpoint is re-recorded only if the saved state changes.

## Test map

All tests go in `aftersign/e2e/niko-identity-and-current-controls.playtest.spec.ts`. Each one uses 390×844 with `hasTouch`, starts from a `playRoute` route in `routes.ts`, and taps visible controls. Every fail-on-main reason comes from served-page behaviour observed at this PR's head.

| AC | Start route | Test name | Fails on main because |
|---|---|---|---|
| AC-1 | `beginEpisodeTwo("blunt","archive-decoy","keep-official-record")`, then tap `#beginEpisodeTwo` | `shows a Niko Thread name card with a one-line intro before Niko's first line` | `#nikoThread` holds only `<p data-niko-route>Niko Thread: I have no route from you to claim.</p>`. `[data-niko-name-card]` has 0 matches, so there is no title and no intro before the first line. |
| AC-2 | `nextJob("blunt")` | `next-job screen shows no Lit stair, return-tone, Saint Orra or vigil buttons` | The visible buttons at `io-next-job` include `Meet Saint Orra`, `Light the vigil — end Episode 1; …` and `Spare the vigil — end Episode 1; …`, so 3 forbidden buttons are visible. The `Lit stair …` and `Kind` / `Evasive` / `Blunt return` buttons already have 0 visible matches on main at this beat. The test still asserts 0 for them so they cannot return, but they are not why it fails on main. |
| AC-2a | `nextJob("kind")` | `vigil ending stays reachable through one opener from the next-job screen` | No vigil opener exists. The vigil buttons sit directly on the job panel, so the opener locator has 0 matches. |
| AC-3 | `nextJob("blunt")`, tap `Take the second packet`, tap `#packetButton` | `red tag describes its current seal state without claiming a prior choice` | Does not fail on main: `applyButtonCopy` in `aftersign/main.js` (red-tag branch, ~line 4112) already sets `Red tag — Saint Orra · seal intact`, and `aftersign/main.js` contains no `seal confirmed` or `You chose` text. This test is a regression guard that keeps the current-state wording and blocks past-choice phrasing from returning. |
| AC-3a | fresh boot at `packet-offered` | `first screen shows one line explaining what the seal means` | `[data-seal-explanation]` has 0 matches. The first screen has Io's line, the packet control and the job copy, but no seal explanation. |
| AC-4 | `doorChoices("kind","remembered-name")` | `Unlit Door option explanations match the dialogue body text size` | `.maud-bell-archive__door-consequence` computes to `11px`, while `.episode-one-ending__recall` computes to `16px`. |

## Risks

- Hiding the vigil tray at `io-next-job` without an opener would remove the only path to the Episode 1 vigil ending (#2577 / #2724 AC-5). AC-2a and `episode-one-ending-served.spec.ts` guard that path.
- `aftersign/e2e/orra-spare-vigil-*.spec.ts`, `orra-return-control.spec.ts`, `m4-act-two.playtest.spec.ts` and `episode-one-ending*.spec.ts` tap vigil buttons straight from `io-next-job`. They need the extra opener tap. Update them in the build PR. Their assertions must stay as they are.
- `niko-thread-shortcut.playtest.spec.ts` asserts `toContainText(routeText)` on `#nikoThread`. The name card adds text but must not replace the route line.
