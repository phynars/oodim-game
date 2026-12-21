// AFTERSIGN — main game module.
// #1724 target-loss handoff: #1721's elapsedMs clock begins when the existing
// packetRelease() transition resolves the held state.packet gesture to a
// sealed/opened outcome. This slice has no state.target field; do not add one.
// Extracted verbatim from the inline <script type="module"> in index.html
// (2026-08-01, flagship DoD amendment §5): index.html is no longer the
// hot file — edit the module that owns your slice. The window.__game
// state contract is unchanged and asserted by the e2e suite.
import * as THREE from "three";
import "./releaseNotes.js";
import { createKioskScene } from "./src/kioskScene.js";
import { createSceneOrchestrator } from "./orchestrators/scene-orchestrator.js";
import { createJobOrchestrator } from "./orchestrators/job-orchestrator.js";
import { createPublishOrchestrator } from "./orchestrators/publish-orchestrator.js";
import { createPacketOrchestrator } from "./orchestrators/packet-orchestrator.js";
import { createMovementOrchestrator } from "./orchestrators/movement-orchestrator.js";
import { createPresentationOrchestrator } from "./orchestrators/presentation-orchestrator.js";
import { createDialogueScrollOrchestrator } from "./orchestrators/dialogue-scroll-orchestrator.js";
import { createEpisodeOrchestrator } from "./orchestrators/episode-orchestrator.js";
import { resolveIoDialogue } from "./src/ioDialogueResolver.js";
import { selectDialogueBranch } from "./src/dialogueSelection.js";
import { EPISODE_TWO_JOBS } from "./src/episodeTwoJobs.js";
import { isFirstDoorStep } from "./src/episodeTwoActOneEnding.js";
import {
  ACT_TWO_OPENING_BEATS,
  renderEpisodeTwoActOneOrchestration,
  resolveEpisodeTwoActOneOrchestration,
} from "./src/episodeTwoActOneOrchestrator.js";
import { NIKO_SHORTCUT_CHOICES } from "./src/nikoThread.js";
import { renderNightPost } from "./src/nightPostRenderer.js";
import { runNightPostBeat } from "./src/runtime/nightPostBeat.js";
import { createCameraController } from "./src/presentation/cameraController.js";
import { createDialogueController } from "./src/presentation/dialogueController.js";
import { createMobileInputController } from "./src/presentation/mobileInputController.js";
import { createFeedbackController } from "./src/presentation/feedbackController.js";
import { renderReturnRecognition } from "./src/presentation/returnRecognitionRenderer.js";
import { createTerminalEndingRenderer } from "./src/presentation/terminalEndingRenderer.js";
import { createPacketPressFeedbackRenderer } from "./src/packetPressFeedbackRenderer.js";
import { createJobOfferController } from "./src/interactions/jobOfferController.js";
import { createPacketOfferController } from "./src/interactions/packetOfferController.js";
import { createRouteChoiceController } from "./src/interactions/routeChoiceController.js";
import { applyPhoneOfferLayout } from "./src/runtime/phoneOfferLayout.js";
import { startRuntimeLoop } from "./src/runtime/runtimeLoop.js";
import {
  DEFAULT_EVALUATE_PACKET_INTENT_THRESHOLDS,
  evaluatePacketIntent,
  PacketIntentController,
  PACKET_OUTCOME,
} from "./src/packetIntent.js";
import {
  buildPacketOutcomeMemoryFact,
  buildSecondActionMemoryFact,
  memoryRefsFromMemory,
  rememberedSkippedRoute,
  SECOND_ACTION,
  secondActionFromMemory,
} from "./src/memoryFacts.js";
import {
  actionForOrraChoice,
  buildOrraRecognitionMemoryFact,
  coerceOrraRecognitionMemory,
  lineCopyForOrraLineId,
  latestOrraRecognitionMemory,
  ORRA_FIRST_CONTACT_LINE_ID,
  ORRA_RETURN_LINE_BY_ACTION,
  selectOrraRecognitionLine,
} from "./src/orraRuntimeLane.ts";
import {
  canonicalFlagshipBeat,
  restoreFlagshipBeat,
} from "./src/runtime/flagshipBeatRestore.js";
import { canDeliverFromScenePointer } from "./src/sceneDeliveryGate.ts";
import { IO_RECOGNITION_BEAT_FEEDBACK } from "./recognition-beat-feedback.js";
import { playRecognitionFeedback } from "./recognition-feedback.js";
import { recognitionEnvelopeAt as recognitionFeedbackEnvelopeAt } from "./src/recognitionFeedbackBridge.ts";
import {
  applyRecognitionDomFeedback,
  computeRecognitionDomFeedback,
  clearRecognitionDomFeedback,
} from "./recognition-dom-feedback.js";
import { resetRecognitionAfterReload } from "./src/runtime/recognitionReloadReset.js";
import { createBootSession } from "./src/runtime/bootSession.js";
import {
  clearAuthoritativeSave,
  readAuthoritativeSave,
  writeAuthoritativeSave,
} from "./server-authoritative-save.js";
import { chooseIoReturningSessionLine } from "../packages/aftersign/src/ioReturningSession";
import { getIoReturningSessionRecognitionLines } from "../apps/web/src/aftersign/ioReturningSessionLines.ts";
// Note (PR #1236): the direct import of `AFTERSIGN_NEXT_JOB_BEAT` was
// removed here — the served-page handoff line is now sourced through
// `buildIoContinueBeats(reason)[1].line` (see the import right below).
// The `packages/aftersign/next-job-beat.js` module still owns the
// canonical beat id/objective and is consumed elsewhere (harness /
// narrative-triage); this module speaks its line through the story-
// facing continue-beats builder so REPLY and HANDOFF live on one axis.
//
// Shipped consumer of `apps/web/src/aftersign/story/ioContinueBeats.ts`
// (PR #1236). `buildIoContinueBeats(reason)` returns the two beats Io
// speaks after the player strikes a return posture:
//   [0] IoContinueReplyBeat    — Io's reply to the tone the player chose
//                                (rendered by lineForBeat at the tone-
//                                reply beat below).
//   [1] IoContinueHandoffBeat  — the invariant red-tag → Saint Orra
//                                handoff line (rendered by lineForBeat
//                                at the following handoff beat).
// The three recognition-beat buttons (Kind / Evasive / Blunt) stamp
// `data-return-reason` (see recognition-beat labeling below), and the
// click handlers store the picked reason on `state.player.returnReason`
// so `lineForBeat()` can look up the matching REPLY + HANDOFF lines
// from this module — not from an inline hardcoded string, and not
// only from the packages/aftersign next-job-beat module. This closes
// the "beat the served page never imports" gap Soren flagged on the
// first draft.
//
// Source-order guard: this comment deliberately avoids naming the beat
// ids literally — mcontinueReachableBeats.test.ts asserts source-order
// by `indexOf` on the raw beat-id strings, so a literal quote up here
// (before the real branches in `lineForBeat`) inverts the ordering and
// reds the test. Same discipline as the npcMemoryDialogue comment
// further down.
import {
  buildIoContinueBeats,
  IO_RETURN_TONE_OPTIONS,
} from "../apps/web/src/aftersign/story/ioContinueBeats.ts";
import { servedIoDialogue } from "./src/ioServedDialogue.js";
import { renderJobAcceptedAcknowledgement } from "../apps/web/src/aftersign/aftersignJobAcceptedRender.ts";
import { stampIoSecondPacketPointer } from "../apps/web/src/aftersign/ioSecondPacketPointerRender.ts";
// PR #1884 re-review (Mara Okonkwo) — Io's job-acceptance line, wired
// into the served page as a SIBLING paragraph next to `#line` (same
// discipline as `#ioSecondPacketPointer` above and `#ioReturnLine` /
// `#ioConsequenceLine` further down). `renderText()` reads
// `state.interaction.lastAction` at the `packet-offered` beat, matches
// the shipped `mloop-*:job-*` format, and stamps the authored ack
// line for that jobId into `<p id="jobTakeAckLine">`. Off-beat the
// paragraph is removed so a stale ack never lingers under a
// different beat. Sibling e2e
// `aftersign/e2e/aftersign-job-take-feel.playtest.spec.ts` real-taps
// the safe-delivery offer and pins the stamped line + jobId axis.
import { stampIoRouteReturnLine } from "./src/ioRouteReturnRender.js";
import { aftersignRouteOutcomeLine } from "../apps/web/src/aftersign/aftersignRouteOutcomeCopy.js";
import { aftersignDeliveryCompleteLine } from "../apps/web/src/aftersign/aftersignDeliveryCompleteCopy.js";
import { aftersignPacketRecallLine, aftersignPacketRecallToken } from "../apps/web/src/aftersign/aftersignPacketRecallCopy.js";
import { stampPacketRecallLine } from "../apps/web/src/aftersign/aftersignPacketRecallRender.ts";
import {
  stampAftersignBeat,
  stampAftersignChoice,
} from "./src/playerVisibleBeatDom.js";
// PR #2419 F1 — SHIPPED CONSUMER (not just a served-reach anchor).
// `apps/web/src/aftersign/ioFirstSceneDialogue.ts` and
// `apps/web/src/aftersign/ioVoiceContract.ts` own the two typed Io-line
// tables that resolve `openedReturn.text` through
// `IO_OPENED_RETURN_LINE` (canonical constant in
// `aftersign/src/ioSealedReturn.ts`, also consumed by
// `packages/aftersign/src/ioReturningSession.ts::openedPacket`).
// Soren's F1 review blocked this PR when the two imports were held
// LIVE only by `void` reads at module scope — a tree-shake defeat
// trick, not a real consumer. The `renderText()` seam below now
// stamps the SELECTED entry's `memoryKey` / `key` / `text.length`
// from both tables onto the existing `#ioReturnLine` sibling at the
// `io-return-recognition` beat, so a copy edit through either
// typed-table surface rides to a player-visible DOM attribute (same
// discipline as `aftersign-io-return-line="<outcome>"` already set
// right next to it). The alignment invariant across the three
// modules lives in
// `apps/web/src/aftersign/ioOpenedReturnLineAlignment.test.ts` as a
// pure vitest check — kept out of main.js's module-load path so a
// TS-side load issue never aborts the shipped graph before
// `window.__game` wires, which would starve every e2e that taps
// the recognition beats.
import {
  AFTERSIGN_IO_FIRST_SCENE_DIALOGUE,
  getAftersignIoPacketReturnLine,
  getAftersignIoRouteReturnLine,
} from "../apps/web/src/aftersign/ioFirstSceneDialogue.ts";
import {
  AFTERSIGN_IO_LINES,
  ioPacketReturnLine,
} from "../apps/web/src/aftersign/ioVoiceContract.ts";
// Shipped consumer of the NPC-memory dialogue dispatcher — turns the
// exports from a spec-only module into a load-bearing surface. At the
// terminal beat in `lineForBeat()` below (reached by tapping through
// packet-choice → recognition → the tone fork → the terminal beat),
// we ask the dispatcher for the memory-reflection lines her durable
// facts justify, and speak the joined text as Io's opening beat before
// the authored pitch. So the same tap that advances the beat now
// renders `ioMemoryResponseLinesFor(...)` into `#line`, satisfying
// Soren's "wire it into served dialogue plus a tap-driven e2e"
// requirement on PR #1228.
//
// Source-order invariant: the reachable-beats graph is asserted by a
// pure test (see apps/web/src/aftersign/mcontinueReachableBeats.test.ts)
// against beat-id occurrences in this file — this comment deliberately
// avoids naming those ids so the invariant is anchored solely by their
// real occurrences inside `lineForBeat()` below, not by comment text.
import { ioMemoryResponseLinesFor } from "./src/npcMemoryDialogue.js";
// Shipped consumer of the NPC memory-recall dialogue module (PR #1343 —
// Soren's second review). The vitest harness surface at
// `apps/web/src/aftersign/windowGameSurface.ts` wires
// `findAftersignNpcMemoryRecallLine` into a "roundTrip" beat, but that
// surface is imported ONLY by `bootWindowGame.ts` — the served
// `aftersign/main.js` never touched the module, so the authored recall
// line never reached the real `#line` DOM node. Same shape as the
// #1228 fix: prepend the recall line to the terminal-handoff beat's
// joined utterance below, so the same tap that lands the player at
// that beat also renders the recall assertion text into `#line`.
// Sibling `aftersign/e2e/npc-memory-recall-dialogue-served.spec.ts`
// drives the served page and asserts the assertion text is present.
//
// Source-order guard: this comment deliberately AVOIDS naming the
// beat ids literally (`io-return-recognition`, `return-tone-choice`,
// the handoff beat), because
// `apps/web/src/aftersign/mcontinueReachableBeats.test.ts` asserts
// their order in this file by `String.indexOf` on the raw beat-id
// strings. A literal quote up here — before the real branches in
// `lineForBeat()` below — inverts the ordering and reds the test.
// Same discipline as the `ioMemoryResponseLinesFor` and
// `ioContinueBeats` comments right above.
import { findAftersignNpcMemoryRecallLine } from "../apps/web/src/aftersign/npcMemoryRecallDialogue.ts";
// #2446 — SHIPPED CONSUMER of the third remembering NPC
// (red-tag-recipient). Each symbol below has a load-bearing call in
// this file; the render block search `#aftersignRedTagRecipientLine`
// and the `deliverPacket` red-tag branch are where they land in the
// player-visible DOM:
//
//   - `recordAftersignThirdNpcRedTagDelivery` runs on the completing
//     red-tag delivery tap (`#packetButton` with
//     `data-packet-job="red-tag"`), flipping the module-scoped
//     `aftersignVerticalSlice` state's `redTagDeliveredToThirdNpc`.
//     It also runs on cold boot / reload to re-hydrate the flag from
//     a saved `redTagDeliveredToThirdNpc: true`.
//   - `resolveAftersignRememberingNpcDialogue(slice,
//     "red-tag-recipient")` stamps the acknowledgment line into
//     `#aftersignRedTagRecipientLine.textContent` on the served page,
//     with `data-aftersign-red-tag-recipient="recognizes-player"`.
//   - `getAftersignStoryState` is read at render time to confirm F1
//     gating is observable on the real served page: the
//     `red-tag-recipient` entry in `.state.npcs` is absent
//     pre-delivery and present post-delivery; its count stamps as
//     `data-aftersign-red-tag-recipient-count`.
//   - `createAftersignVerticalSliceState` constructs the fresh slice
//     on cold boot and reload.
//
// The flag is persisted into the save payload via
// `persistence.js`'s `getRedTagDeliveredToThirdNpc` thunk (below in
// `createPersistHelpers(...)`), and read back on cold-boot restore
// just below the `const stored = ...` line, so the "deliver → reload
// → still acknowledged" loop is covered without any disposable
// pass-through call. Sibling e2e
// `aftersign/e2e/aftersign-red-tag-recipient-served.spec.ts` drives
// the served page end-to-end.
//
// Note on served-reach: the barrel `apps/web/src/aftersign/
// verticalSliceState.ts` re-exports from `verticalSliceRuntimeState`,
// `windowGameSurface`, AND `verticalSliceDurableSave`. Vite's module
// loader walks every re-export declaration (not just the names main.js
// pulls), so all three sibling modules land in the served graph that
// `scripts/served-reach.mjs` checks — no disposable call needed.
import {
  createAftersignVerticalSliceState,
  getAftersignStoryState,
  recordAftersignThirdNpcRedTagDelivery,
  resolveAftersignRememberingNpcDialogue,
} from "../apps/web/src/aftersign/verticalSliceState.ts";
import {
  DEFAULT_KIOSK_CAMERA_RIG,
  computeKioskCameraTarget,
  createKioskCameraRigState,
  stepKioskCameraRig as stepKioskCameraRigModel,
} from "./src/kioskCameraRig.js";
import {
  DEFAULT_PLAYER_MOVEMENT_FEEL,
  checkPlayerMovementFeel,
  createPlayerMovementState,
  normalizeMoveInput,
  stepPlayerMovement as stepPlayerMovementModel,
  stepPlayerMovementFixedUpdate,
} from "./src/playerMovementFeel.ts";
import {
  DEFAULT_MOBILE_MOVE_PAD_FEEL,
  attachMobileMovePad,
  checkMobileMovePadFeel,
} from "./src/mobileMovePad.ts";
import {
  DEFAULT_FAILURE_STING_FEEL,
  failureStingEnvelopeAt,
} from "./src/failureStingFeedback.ts";
import {
  INTERACTION_CONFIRM_FEEL,
  interactionConfirmEnvelopeAt,
} from "./src/interactionConfirmFeel.js";
import { createReducedMotionPreference } from "./src/reducedMotionPreference.js";
import { resolvePlayerId } from "./src/playerIdentity.ts";
import {
  buildIoRecognitionSnippets,
  selectIoRecognitionDialogue,
} from "./src/ioRecognitionOrchestration.ts";
// Return-tone choice feel — pinned 39-value table (3 postures × 13
// numbers) authored under apps/web/. Wiring it into main.js here is
// what turns the module from a contract-only design token into a
// SHIPPED consumer: the served surface exposes
// `window.__game.applyReturnToneFeel(reason)`, which stamps the
// press envelope's CSS variables onto the [data-aftersign-return-surface]
// node in index.html. The same reason token that drives the voice
// memory thread now also drives the DOM press envelope — one axis,
// one lookup, no drift between voice and feel.
import {
  AFTERSIGN_RETURN_TONE_SURFACE_SELECTOR,
  applyAftersignReturnToneChoiceFeel,
  clearAftersignReturnToneChoiceFeel,
} from "../apps/web/src/aftersign/returnToneChoiceFeel.ts";
// Tap-choice target feel — pinned 44px minimum on both axes for every
// button that COMMITS a fork (packet gesture, route-memory forks,
// delivery). Wiring it into main.js here is what turns
// `tapChoiceFeel.ts` from a pure primitive into a SHIPPED runtime
// contract: the served surface exposes
// `window.__game.getTapChoiceFeelReport()`, which walks every
// `[data-aftersign-tap-choice]` element in the live DOM and reports
// per-surface width/height + shortfall. A future renderer regression
// (a 40px button, a squished packet tap zone) reds
// servedSurface.contract.test.ts + any dev overlay that reads the
// report before the player ever mis-taps.
import {
  AFTERSIGN_TAP_CHOICE_SURFACE_SELECTOR,
  assertAftersignTapChoiceSurfaces,
} from "../apps/web/src/aftersign/tapChoiceFeel.ts";
import { measureTapTargetAdjacency } from "../apps/web/src/aftersign/mobileTapTargetFeel.ts";
// Tap-confirm feel — flagship press envelope stamped on the ONE button
// the player just committed with (packet, acknowledge/skip route,
// deliver, ask-for-next-job). Wiring it into main.js here is what
// turns `tapConfirmFeel.ts` from a pure primitive (with harness-only
// consumers) into a SHIPPED consumer on the served page: the four
// click handlers below call
// `window.__game.applyTapConfirmFeel(choiceId)` BEFORE `choose(...)`
// so the CSS variables + `data-aftersign-tap-confirm="armed"` marker
// land on the very element the finger just touched, and only that
// element (a tray-wide flash would smear the beat). Same file, same
// choice-id vocabulary as the tap-choice size seam right above — one
// axis, no drift between "the button is big enough" and "the button
// felt like it counted".
import {
  applyFlagshipTapConfirmFeel,
  FLAGSHIP_TAP_CONFIRM_FEEL,
} from "../apps/web/src/aftersign/tapConfirmFeel.ts";
// Orra's first-name dialogue — the pharmacy-sign beat where Saint
// Orra hands the courier a sealed name-case. Wiring it into main.js
// here is what turns `orraFirstNameDialogue.ts` from a contract-only
// data module into a SHIPPED consumer: the served surface exposes
// `window.__game.renderOrraFirstNameDialogue(choiceId)`, which
// resolves the beat and stamps `#speaker` / `#line` with the joined
// lines + `data-beat-id="orra-first-name"` + `data-choice-id`. A
// tap harness can locate the beat via attribute selectors (same
// vocabulary as `stampAftersignBeat` / `stampAftersignChoice`), and
// a player sees Orra's voice land in the shipped `#line` paragraph.
// Sibling `orraFirstNameDialogue.servedButton.test.ts` drives every
// choice against the real served `index.html` and pins the stamps.
import {
  renderOrraFirstNameDialogue,
} from "../apps/web/src/aftersign/orraFirstNameDialogue.ts";
// M3-E1 (#2260) — Saint Orra's red-tag payback. The three symbols
// below drive renderText()'s payback button and choose()'s commit
// branch at the io-return-recognition beat. The pure contract lives
// in `./src/orraPayback.js`:
//   • orraPaybackActionForDelivery({ id, outcome }) → the stable
//     action id the button stamps as `data-orra-payback-action`.
//   • orraPaybackLabel(action) → the authored button copy.
//   • orraPaybackEndingBeat(action) → the ending-beat id the action
//     carries forward for #2259's consumer spec (the engine's
//     `AftersignStoryBeatId` union has no slot for an ending beat
//     today; this token is a forward hook, not a current render).
// Played-not-driven proof lives in
// `aftersign/e2e/orra-payback.playtest.spec.ts` — sealed-outcome
// commit → `carry-name-to-bell-archive` button visible + enabled,
// and the id survives a reload against the same slot.
import {
  orraPaybackActionForDelivery,
  orraPaybackLabel,
  orraPaybackEndingBeat,
} from "./src/orraPayback.js";
// M-LOOP-E1 (#1372) — route/risk choice each run, recorded as a
// memory fact that feeds the next run. Wiring it into main.js here
// turns `routeRiskMemory.ts` from a pure contract into a SHIPPED
// consumer: the served surface stamps two tappable buttons into
// `[data-aftersign-route-risk-surface]` during the packet-choice
// beat, each tap records `state.player.routeRisk` (piggybacks on
// `buildPersistPayload`'s `player` clone, so it round-trips across
// reload with zero new persistence code), and the runtime seams
// `window.__game.renderRouteRiskChoice()` +
// `window.__game.getOfferedActions()` expose the same shape to the
// harness. The action set diverges next run — the "loop" input the
// sibling `computeOfferedActions` consumer needs.
import {
  AFTERSIGN_ROUTE_RISK_SURFACE_SELECTOR,
  computeOfferedActions,
  recordRouteRun,
  renderRouteRiskChoice,
} from "../apps/web/src/aftersign/routeRiskMemory.ts";
import { buildRouteRiskRenderSignature } from "./src/routeRiskRenderSignature.js";
import { routeRiskMemoryForPacketChoice } from "./src/keptSealRouteRisk.js";
import {
  playRouteRiskConfirmFeedback,
  ROUTE_RISK_CONFIRM_FEEL,
} from "./src/routeRiskConfirmFeedback.js";
import { playPacketChoiceIntentFeedback } from "./src/packetChoiceIntentFeedback.ts";
import {
  PACKET_INTERACTION_OUTCOME,
  applyPacketFeedback,
  feedbackForPacketOutcome,
  registerPacketChoice,
} from "./src/packet-interaction.js";
// Player-facing labels for the four route-risk action ids the
// writer above stamps as `<button>` children. Passed as
// `labelForAction: routeRiskActionLabel` at both
// `renderRouteRiskChoice({...})` sites below so the served buttons
// render authored copy instead of the raw action ids
// (`"take-the-shortcut"`). The two route strings are sourced from
// `aftersignJobOfferCopy.firstRun` — same vocabulary Io speaks in
// her offer line, no drift. Soren's REQUEST_CHANGES on #1747.
import { routeRiskActionLabel } from "../apps/web/src/aftersign/routeRiskActionLabels.js";
import { routeRiskLabelsForDelivery } from "./src/redTagRouteOfferLabels.js";
// Scene-transition juice — the three-phase envelope (recognition-
// settle → job-offer-rise → route-commit) that plays when the beat
// crosses a scene boundary (kiosk → io-return, io-return → orra-
// return). Wiring it into `main.js` here turns
// `aftersignSceneTransitionFeel.ts` from a harness-only spec
// (imported previously ONLY by bootWindowGame.ts, the vitest boot
// harness) into a SHIPPED consumer on the served page: setBeat
// derives the AftersignSceneId of the previous + next beat, and
// when the id flips it disposes any in-flight transition layer and
// mounts a fresh one via `resolveAndPlayAftersignSceneTransition`,
// which appends `.aftersign-scene-transition` under
// `[data-aftersign-scene-transition-surface]` with every feel number
// stamped as `dataset.*`. The served CSS in `index.html` reads those
// custom-property mirrors to drive the vignette + bloom + camera
// drift on the same envelope the harness pins. Same shape as the
// `applyReturnToneFeel` / `applyTapConfirmFeel` / `renderRouteRiskChoice`
// seams above — a runtime seam on `window.__game` a harness or
// dev overlay can drive with the same vocabulary the served DOM
// consumes.
//
// Beat → scene lookup: the beat ids `main.js` uses map to the three
// `AftersignSceneId` values as follows —
//   packet-offered / packet-choice / packet-delivered / arrival →
//     kiosk (the counter, before the player leaves for the return leg).
//   io-return-recognition / return-tone-choice / io-next-job →
//     io-return (Io's return-session dialogue).
//   (Orra's dedicated beats live behind the harness surface only
//    today; when the served page grows them, add an "orra-return"
//    row here — the resolver already knows the id.)
// A beat we don't recognize returns null → the transition is a
// no-op, matching the resolver's "scene didn't change → null"
// early-out. That's the same shape sibling seams use to fail safe.
import {
  AFTERSIGN_SCENE_TRANSITION_FEEL,
  resolveAndPlayAftersignSceneTransition,
} from "../apps/web/src/aftersign/aftersignSceneTransitionFeel.ts";
// PR #1549 — aftersign job-take feel. Prior to this wire the resolver
// was imported ONLY by `harness/bootWindowGame.ts` (the vitest boot
// harness) and its consumer test drove `game.input.choose("take-job-*")`
// against a synthetic DOM — the served page (this file) never rendered
// the `[data-aftersign-job-take]` locator and never stamped the frozen
// feel row onto the button the player's finger actually touches. Soren
// blocked #1549 three times on that gap. Same shape as the
// `applyFlagshipTapConfirmFeel` seam above: at the packet-offered beat
// the offer-render loop below resolves the feel row for the mloop
// action id + route + risk axes and stamps it onto the dynamically
// created `<button id="job-offer-<jobId>">` before wiring the click
// callback that commits the fork; the SAME row is re-stamped inside
// the callback so a player-visible `data-aftersign-job-take="armed"`
// marker lands on the very element the finger just pressed. The e2e
// `aftersign-job-take-feel.playtest.spec.ts` real-taps that button
// and pins the CSS-var stamp + dataset marker — CONSUMER +
// PLAYED-NOT-DRIVEN both green on the shipped surface, not a harness.
import {
  AFTERSIGN_JOB_TAKE_FEEL,
  resolveAftersignJobTakeFeel,
} from "../apps/web/src/aftersign/aftersignJobTakeFeel.js";
import { chooseAftersignJobOfferCopy } from "../apps/web/src/aftersign/aftersignJobOfferCopy.js";
// #1765 (Soren's fourth REQUEST_CHANGES) — Io's round-to-round
// consequence line. Wiring it in main.js here is what turns
// `aftersign/src/ioLoopConsequenceCopy.js` from an isolated copy
// table into a SHIPPED consumer on the served page: at the
// packet-offered beat renderText() below stamps a
// `<p id="ioConsequenceLine" data-aftersign-io-consequence-line>`
// paragraph into the visible `#offeredJobs` tray, right beside the
// route/risk copy the offer buttons render, keyed on the SAME
// `packetOutcomeFactObject` axis (`sealed` / `opened`, fresh boot →
// `pending`). Soren's prior three reviews blocked the wire into
// `bootWindowGame.ts` (the vitest boot harness) because a snapshot
// consumer is not a player-visible consumer; this import lands the
// line in the DOM a player actually reads. Sibling e2e
// `aftersign/e2e/io-loop-consequence-line-served.spec.ts` real-taps
// the served page across a full loop and pins the fresh-boot
// (`pending`) → sealed literal divergence element-level.
import { renderAftersignIoLoopAffordance } from "./ioLoopAffordance.js";
import {
  renderIoRoundVoice,
  resolveIoReturnVoice,
  resolveIoRoundOfferLine,
} from "./orchestrators/voice-orchestrator.js";
import { IO_DEFAULT_OFFER_LINE } from "./src/ioDefaultOfferCopy.js";
// #1812 (Refs #1812) — Io's return-recognition voice, wired into the
// served page as a SIBLING paragraph next to `#line`. Same shape as
// the `#ioConsequenceLine` sibling that `ioLoopConsequenceLine` above
// ships into `#offeredJobs`: an authored copy module is turned into
// a shipped consumer by rendering its selected literal into ITS OWN
// player-visible paragraph — NOT into `#line`, whose textContent
// belongs to `aftersign/src/ioRecognitionDialogue.ts::RETURNING_LINES`
// via `state.npcs.io.lastLine` (contract-pinned by
// `io-phone-ready-look-sound-contract.spec.ts:287` on `lineText`).
// `renderText()` below stamps one `<p id="ioReturnLine"
// data-aftersign-io-return-line="<outcome>">` sibling containing the
// exact `IO_VOICE.returned.sealed | .opened | .unknown` literal
// selected by `ioReturnLine(state.delivery.outcome)`; off-beat the
// paragraph is removed so a stale sibling never lingers under a
// different beat. Reads `state.delivery.outcome` (the runtime field
// deliverPacket() writes at `"sealed" | "opened"` — see
// `deliverPacket` below) rather than a non-existent
// `state.packet.outcome`. `IO_VOICE.returned` is referenced statically
// at the off-beat teardown to keep the copy-table binding load-
// bearing under tree-shake.
import {
  IO_VOICE,
  IO_TARGET_LOSS_LINE,
} from "./src/ioVoice.js";

// #1829 (Soren's fourth REQUEST_CHANGES) — Io's target-loss line is
// SINGLE-SOURCED from `./src/ioVoice.js::IO_TARGET_LOSS_LINE`. The
// served `aftersign/index.html` ships the `#targetLossPrompt`
// paragraph EMPTY; this stamp writes the authored line onto the
// element's `textContent` at boot, so the constant is the ONE source
// that drives the DOM (no HTML mirror to hold in sync via a string
// pin). A `<script type="module">` is deferred by spec, so the DOM
// is parsed by the time this top-level statement runs and
// `#targetLossPrompt` is present. The played e2e
// `aftersign/e2e/target-loss-feedback.spec.ts` asserts
// `toHaveText(IO_TARGET_LOSS_LINE)` after driving a real packet
// release, proving the runtime stamp lands. `servedSurface.contract.test.ts`
// pins the import + this stamp so a future refactor that drops
// either half reds before player-visible drift.
{
  const targetLossPromptEl = document.getElementById("targetLossPrompt");
  if (targetLossPromptEl) {
    targetLossPromptEl.textContent = IO_TARGET_LOSS_LINE;
  }
}

import { playIoReturnLineFeedback } from "./src/ioReturnLineFeedback.js";
import { playIoReturnLineTactileFeedback } from "./return-line-tactile.js";
import {
  armIoReturnActionFeedback,
  IO_RETURN_ACTION_AUDIO,
  playIoReturnActionAudio,
} from "./src/ioReturnActionFeedback.js";
import { createIoReturnActionFeedbackController } from "./src/presentation/ioReturnActionFeedbackController.js";

const ioReturnActionFeedbackController = createIoReturnActionFeedbackController({
  getState: () => state,
  armFeedback: armIoReturnActionFeedback,
  playAudio: playIoReturnActionAudio,
  audioCue: IO_RETURN_ACTION_AUDIO.cue,
});
const armIoReturnActionFeedbackOnce = () => ioReturnActionFeedbackController.armOnce();
import { applyAftersignJobOfferActionFeel } from "../apps/web/src/aftersign/ioJobOfferActionFeel.ts";
import { aftersignRouteRiskToJobTone } from "../apps/web/src/aftersign/aftersignRouteRiskToJobTone.ts";
// PR #1563 follow-up (Soren's REQUEST_CHANGES on the unwired copy
// module). `packetInteractionCopy.js` authors the three-state copy
// for the `#packetButton` surface (idle before the gesture, sealed
// after a plain tap, opened after a hold+pull). Wiring it in main.js
// here is what turns the module from a "correct in isolation" export
// into a SHIPPED consumer on the served page: `applyPacketButtonCopy`
// writes the visible `<span>` text + a `data-packet-button-copy-state`
// stamp onto the very button the finger touches, called once on boot
// with `"idle"` and inside `commitPacketOutcome` when the
// PacketIntentController lands SEALED / OPENED — the ONE funnel where
// the tap-driven outcome commits. Sibling
// `packetInteractionCopy.consumer.test.ts` mounts the exact index.html
// markup, simulates the tap-driven commit, and asserts the visible
// text + data-attr both flip.
import { applyPacketButtonCopy } from "../apps/web/src/aftersign/packetInteractionCopy.js";
import { PACKET_CHOICE_AFFORDANCE, SEAL_EXPLANATION } from "./src/packetChoiceAffordance.js";
// #1701 (Refs #1698) — served-page DOM writer for the PREVIEWED
// outcome. Wiring it in main.js here turns PREVIEWED from a
// contract-only enum value into a SHIPPED consumer on the served
// page: on every `packetRelease` below we replay the real
// gesture log through `evaluatePacketChoiceGesture` (imported
// right below), and when the feel judge returns
// `feedback: "previewed"` for a tap under 60ms we stamp
// `data-packet-feedback="previewed"` on the very `#packetButton`
// element the finger touched. Any other verdict clears the
// attribute so a subsequent commit doesn't inherit the previous
// glance marker. Sibling `packetPreviewFeedback.consumer.test.ts`
// mounts the real `aftersign/index.html`, drives a click through
// the SAME writer, and pins the stamp on the shipped element.
//
// Note (draft 2 → 3): `packetRelease` still uses
// `packetIntent.release(...)` — NOT `previewRelease` — because
// the M-WIRE-EINT harness `choose("keep-sealed")` simulates a
// release inside the 60ms preview window and must still commit
// SEALED. Draft 3 (Soren's REQUEST_CHANGES) drives the DOM stamp
// off the FEEL-side judge on the gesture log INSTEAD of the pure
// controller's outcome enum — so the served preview seam lives on
// its own axis and the commit path stays typed to SEALED/OPENED.
import { applyPacketPreviewFeedback } from "../apps/web/src/aftersign/packetPreviewFeedback.js";
import {
  advancePacketPressFeedback,
  beginPacketPressFeedback,
} from "./src/packet-press-feedback.ts";
import {
  PACKET_PRESS_TACTILE_CUE,
  packetPressPrefersReducedMotion,
} from "./src/packetPressTactileCue.ts";
// #1701 draft 3 (Soren's REQUEST_CHANGES on draft 2) — the feel-side
// judge is what ACTUALLY drives the served-page PREVIEWED stamp. The
// pure `packetIntent.release(...)` path stays typed to SEALED/OPENED
// (so M-WIRE-EINT's simulated `choose("keep-sealed")` still commits
// SEALED — the reason draft 2 kept `release()` here); a PARALLEL
// gesture-summary is fed to `evaluatePacketChoiceGesture`, whose
// `feedback: "previewed"` verdict is what the DOM writer stamps. So
// a real player tap on `#packetButton` under 60ms actually stamps
// `data-packet-feedback="previewed"` on the shipped element — the
// gap Soren blocked draft 2 on.
import {
  DEFAULT_PACKET_CHOICE_FEEL,
  evaluatePacketChoiceGesture,
} from "../apps/web/src/aftersign/packetChoiceFeel.ts";
// #1395 — computeOfferedJobs served-page consumer. Wiring it in main.js
// here is what closes the gap Ivy filed in #1393/#1395: the primitive
// (packages/aftersign/src/computeOfferedJobs.ts) already ships and the
// harness surface (apps/web/src/aftersign/windowGameSurface.ts) consumes
// it, but the SERVED aftersign/main.js never rendered its output — so
// a returning player who reaches `packet-offered` saw only the packet-
// tap button, not the completed-set job offers. At renderText() below
// the packet-offered beat now derives PlayerMemory from the durable
// `state.packet.delivered` flag (delivered → `priorOutcome:"completed"`,
// undelivered → undefined → safe default) and stamps one
// `<button id="job-offer-<jobId>" data-aftersign-tap-choice="offer-<jobId>">`
// per selected id into `#offeredJobs`. Sibling e2e
// `aftersign/e2e/job-offers-played.spec.ts` plays the loop and pins the
// completed-set render.
import { selectIoJobOffers } from "../packages/aftersign/src/computeOfferedJobs";
// PR #1624 (Soren's third REQUEST_CHANGES) — served-page derivation
// of the third mechanical M-LOOP axis. Before this the served
// renderer collapsed `state.npcs.io.memory.length > 0` into
// `priorOutcome:"completed"`, so the debt-held branch was
// unreachable through the shipped surface even though the primitive
// (`computeOfferedJobs.ts`) handled it and the harness surface
// wiring (`resolveOfferedJobsMemory` guard) accepted it. The module
// mints the SAME `PlayerMemory` shape the primitive consumes,
// keying on Io's delivery-outcome facts:
//   sealed history → `{ priorOutcome: "completed" }`
//   opened-only history → `{ debtHeld: <count of opened facts> }`
//   otherwise → `undefined`
// Consumed once at `packet-offered` render time below (search for
// `offeredJobsMemoryFromIoMemory(` — the ONE call site the
// consumer test also drives).
import { offeredJobsMemoryFromIoMemory } from "./src/offeredJobsMemoryFromIoMemory.js";
import { deliveryForAftersignJob } from "./src/jobRegistry.js";
import { servedMloopDivergenceKey } from "./mloop-served-divergence.js";
// #1568 — element-level M-LOOP fingerprint stamped on the offer button
// the player actually taps. `fingerprintJobOfferAction` is the same
// primitive `jobOfferActionFingerprint.consumer.test.ts` drives
// against `story.offeredJobs` and the M-LOOP contract test asserts
// against `computeOfferedJobs`; wiring it into the served renderer
// closes Soren's "load-bearing at the DOM the player taps" gap by
// putting `semanticKey` (`<id>#<risk>`) on the button as
// `data-offer-fingerprint`, so a taps-only e2e can prove divergence
// element-level (not text-level) without touching
// `window.__game.getSnapshot()`.
import { fingerprintJobOfferAction } from "../packages/aftersign/src/jobOfferActionFingerprint";
// PR #1422 — per-jobId M-LOOP action authoring layered on TOP of the
// `selectIoJobOffers` output. `selectIoJobOffers` owns which jobIds are
// offered and the visible `label · risk` text; this module owns the
// memory-gated action id that rides on `lastAction` and the
// `data-mloop-*` attributes stamped on each button so a played-through
// e2e can pin the memory posture the tap committed under.
import {
  getMloopAvailableAction,
  selectMloopJobCopy,
} from "./mloop-copy.js";
import { stampJobOfferData } from "./src/jobOfferDom.js";
// PR #1715 (#1714) — shipped consumer of the Io ledger copy contract.
// `chooseIoLedgerLine` is the SINGLE source of the three ledger-facing
// facts Io names: `sealed` / `opened` at `io-return-recognition` (Io
// acknowledges what came back off the counter), and `returned` at
// `io-next-job` (the fact is now the player's — Io hands the next
// job on top of it). renderText() stamps the resolved line onto the
// shipped `#ioLedgerLine` DOM node and mirrors the fact as
// `data-io-ledger-fact` for a tap-driven e2e to pin the literal
// element-level (not text-only). Off-beat both are cleared so a
// stale ledger stamp can't smear into an unrelated beat.
import { chooseIoLedgerLine } from "./src/ioLedgerLine.ts";
import { armJobOfferFeel, JOB_OFFER_FEEL } from "./src/jobOfferFeel.js";
import { attachJobOfferPressFeedback } from "./src/jobOfferPressFeedback.js";
import { applyJobOfferChoiceFeedback } from "./src/jobOfferChoiceFeedback.js";
import { playJobOfferFocusFeedback } from "./src/jobOfferFocusFeedback.js";
import { JOB_OFFER_CONFIRM_AUDIO } from "./src/jobOfferConfirmAudio.js";
import { AFTERSIGN_INTERACTION_CONFIRM_STING } from "../apps/web/src/aftersign/aftersignInteractionConfirmSting.ts";
import { createAftersignAudioController } from "./audio.js";
import { playJobOfferTapHaptic } from "./src/jobOfferTapHaptics.ts";
import { playJobOfferAcknowledgementFeel } from "./src/jobOfferAcknowledgementFeel.js";
import { buildMloopJobOfferSignature } from "./src/mloopJobOfferSignature.ts";
import { offerTrayState, setOfferTrayVisibility } from "./src/offer-tray-render.js";
// Pointer-to-render feel primitive. Wiring it into main.js here is
// what turns `inputAcknowledgeLatency.ts` from a pure model into a
// SHIPPED runtime contract: the served page timestamps every real
// `pointerdown` at `performance.now()`, then closes the loop after
// `composer.render()` on the next rAF tick — one 60Hz frame budget,
// measured on the real DOM, exposed on `window.__game.input.
// getPointerToRenderLatencyReport()`. The harness projection
// (bootWindowGame.ts) exposes the SAME four methods over the same
// primitive so vitest and Playwright can pin the seam identically.
import { createPointerToRenderLatencyRuntime } from "./src/pointerToRenderRuntime.ts";
// Runtime seam extractions (PR #1358) — the served page consumes the
// same primitives the harness's bootWindowGame.ts pins in tests. Import
// each symbol EXACTLY ONCE from its owning module (ES module rule; a
// duplicate binding is a parse-time SyntaxError that would black-screen
// the page). `createPersistHelpers` is the persistence-runtime factory
// that returns { buildPersistPayload, persist, persistAuthoritative }.
import { emptySave } from "./src/runtime/persistence.js";
import {
  coerceLastSeenBucket,
  lastSeenBucketForDate,
  selectIoReturnGreeting,
} from "./src/ioReturnGreeting.js";
import { createPersistenceOrchestrator } from "./orchestrators/persistence-orchestrator.js";
import { attachRuntimeInputAdapters } from "./src/runtime/inputAdapters.js";
import { attachVigilChoiceController } from "./src/vigilChoiceController.js";
import { readPlayerMemory, selectBootIoMemory, writePlayerMemory } from "./src/runtime/playerMemory.js";
import { createCameraPoseSampler } from "./src/runtime/feedbackRuntime.js";
import { targetLossFeedbackAt } from "./src/targetLossFeedback.ts";
import { targetLossElapsedMs } from "./src/targetLossFirstFrame.ts";
import { deliverySnapshotState } from "./src/deliverySnapshotState.js";
import {
  publishEpisodeOneEndingToWindowGame,
  renderEpisodeOneEnding,
  resolveEpisodeOneEnding,
} from "./src/episodeOneEnding.js";
import { hasLiveMaudChoices, renderMaudBellArchive } from "./src/maudBellArchive.js";
import { resolveIoFinalDialogue } from "./src/ioFinalDialogue.js";
import "./soundButtonSelected.js";

/**
 * PR #1549 — DOM writer that stamps the frozen aftersign-job-take feel
 * row onto an offered-job button. Called TWICE per button lifecycle:
 *
 *   1. At render time with `state="ready"` — the button is mounted
 *      but not yet pressed; CSS vars land so a stylesheet (or a
 *      trip-wire e2e) can pin them before the tap.
 *   2. Inside the click callback with `state="armed"` — the same row
 *      re-stamped so `data-aftersign-job-take` flips from the ready
 *      marker to `"armed"`, letting a played-through spec assert the
 *      acknowledgment landed on the exact element the finger touched
 *      (not the tray).
 *
 * Shape mirrors `applyFlagshipTapConfirmFeel` on the sibling
 * tap-confirm seam — a decorative FEEL projection that MUST NEVER
 * throw. Callers wrap in try/catch as an extra guard, but the writer
 * itself validates the element + row shape defensively so a fresh
 * DOM never black-screens on a bad axis lookup.
 *
 * CSS variables written (values include their unit suffix so the
 * consuming stylesheet can drop them into `transition` shorthands
 * verbatim):
 *   --aftersign-job-take-duration-ms
 *   --aftersign-job-take-hold-ms
 *   --aftersign-job-take-travel-px
 *   --aftersign-job-take-scale-from
 *   --aftersign-job-take-scale-peak
 *   --aftersign-job-take-scale-settle
 *   --aftersign-job-take-glow-peak
 *   --aftersign-job-take-glow-settle
 *   --aftersign-job-take-shadow-lift-px
 *   --aftersign-job-take-easing-press
 *   --aftersign-job-take-easing-release
 *   --aftersign-job-take-easing-glow
 *
 * Data attributes stamped:
 *   data-aftersign-job-take          "ready" | "armed"
 *   data-aftersign-job-take-action   the mloop action id (locator
 *                                    key for a played e2e).
 *
 * @param {HTMLElement} element
 * @param {ReturnType<typeof resolveAftersignJobTakeFeel>} row
 * @param {"ready" | "armed"} state
 * @returns {void}
 */
const jobOrchestrator = createJobOrchestrator({
  selectIoJobOffers,
  fingerprintJobOfferAction,
  offeredJobsMemoryFromIoMemory,
  resolveAftersignJobTakeFeel,
  defaultJobTakeFeel: AFTERSIGN_JOB_TAKE_FEEL,
  offerTrayState,
  setOfferTrayVisibility,
  routeRiskMemoryForPacketChoice,
  buildRouteRiskRenderSignature,
});

const canvas = document.querySelector("#scene");
const line = document.querySelector("#line");
const speaker = document.querySelector("#speaker");
// PR #1715 (#1714) — served-page DOM node the Io ledger copy
// contract writes to. Null-guarded at write time because a very old
// cached index.html (pre-#1714) won't have the element and the
// recognition line surface must not black-screen just because the
// ledger seam can't find its shipped node.
const ioLedgerLine = document.querySelector("#ioLedgerLine");
const stateReadout = document.querySelector("#stateReadout");
// The readout is a debug line ("story: packet-offered · packet … · player
// x,z"). Keep it in the DOM (specs read its text) but hide it from players
// unless `?debug=1` is on the URL.
if (stateReadout && new URLSearchParams(window.location.search).get("debug") !== "1") {
  stateReadout.hidden = true;
}
const failureSting = document.querySelector(".failure-sting");
const feedbackController = createFeedbackController({ document, failureSting });
const dialogueController = createDialogueController({ line, speaker });
const { syncMoreBelowCue, scrollDialogueToNewestSection } = createDialogueScrollOrchestrator({
  document,
  window,
  getComputedStyle,
  ResizeObserver,
  requestAnimationFrame,
  setTimeout,
});
window.addEventListener("scroll", syncMoreBelowCue, { passive: true });
window.addEventListener("resize", syncMoreBelowCue);
const packetButton = document.querySelector("#packetButton");
const packetPressFeedbackRenderer = createPacketPressFeedbackRenderer({
  button: packetButton,
  beginFeedback: beginPacketPressFeedback,
  advanceFeedback: advancePacketPressFeedback,
  tactileCue: PACKET_PRESS_TACTILE_CUE,
  prefersReducedMotion: packetPressPrefersReducedMotion,
  now: () => performance.now(),
  requestFrame: requestAnimationFrame,
  vibrate: (durationMs) => {
    if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
    try {
      navigator.vibrate(durationMs);
    } catch {
      // Haptic pulse is decorative; blocked or unsupported vibrate is silent.
    }
  },
});
const playPacketPressFeedback = () => packetPressFeedbackRenderer.play();

// #1563 — stamp the idle label + hint on the packet button at boot,
// before any tap. `applyPacketButtonCopy` is null-safe, so a jsdom
// mount without this button (unit-test harness) is a no-op.
try {
  applyPacketButtonCopy(packetButton, "idle");
} catch {
  /* copy writes are decorative and MUST NEVER black-screen boot */
}
const routeChoice = document.querySelector("#routeChoice");
const routeChoiceLabel = routeChoice.querySelector(".route-choice-label");
const acknowledgeRouteButton = document.querySelector("#acknowledgeRouteButton");
const skipRouteButton = document.querySelector("#skipRouteButton");
// The route-memory fork stays on the packet-choice beat, so its receipt
// must be rendered from durable choice state rather than a transient click.
// `routeMemoryConfirmation` holds the authored label of the LAST tapped
// route-memory action; the MutationObserver + stamp helper below re-emit
// a visible `<p data-aftersign-route-memory-confirmation>` child onto
// `#routeRiskChoice` every time the tray rebuilds — the writer at
// `renderRouteRiskChoice` clears children to re-emit buttons, so a
// one-shot append from the click handler would be wiped on the next
// render pass. Sibling e2e locator
// `#routeRiskChoice [data-aftersign-route-memory-confirmation]`
// reads this text — a player-visible receipt of the choice they
// just tapped, surviving the action-set divergence that happens
// immediately after.
let routeMemoryConfirmation = null;
// The receipt is scoped to the packet whose route button was tapped. Route
// memory itself carries between deliveries; a visible acknowledgement does not.
let routeMemoryConfirmationDeliveryId = null;
const ROUTE_MEMORY_CONFIRMATION_ATTR =
  "data-aftersign-route-memory-confirmation";
const stampRouteMemoryConfirmation = () => {
  if (typeof document === "undefined") return;
  const host = document.querySelector("#routeRiskChoice");
  if (!host) return;
  if (
    !routeMemoryConfirmation ||
    routeMemoryConfirmationDeliveryId !== state.delivery.id
  ) {
    const stale = host.querySelector(`[${ROUTE_MEMORY_CONFIRMATION_ATTR}]`);
    if (stale) stale.remove();
    return;
  }
  let node = host.querySelector(`[${ROUTE_MEMORY_CONFIRMATION_ATTR}]`);
  if (!node) {
    node = document.createElement("p");
    node.setAttribute(ROUTE_MEMORY_CONFIRMATION_ATTR, "");
    node.style.margin = "6px 0 0 0";
    node.style.pointerEvents = "none";
    host.appendChild(node);
  } else if (node.parentElement !== host) {
    host.appendChild(node);
  }
  node.setAttribute("role", "status");
  node.setAttribute("aria-live", "polite");
  const confirmation = `Selected route: ${routeMemoryConfirmation}. Route recorded for this delivery.`;
  if (node.textContent !== confirmation) {
    node.textContent = confirmation;
  }
};
if (typeof document !== "undefined" && typeof MutationObserver !== "undefined") {
  const host = document.querySelector("#routeRiskChoice");
  if (host) {
    const observer = new MutationObserver(() => {
      if (!routeMemoryConfirmation) return;
      if (!host.querySelector(`[${ROUTE_MEMORY_CONFIRMATION_ATTR}]`)) {
        stampRouteMemoryConfirmation();
      }
    });
    observer.observe(host, { childList: true });
  }
}
// #1372: the M-LOOP-E1 route/risk surface. The writer
// `renderRouteRiskChoice` stamps one `<button
// data-aftersign-tap-choice="…">` per offered action into this
// container on every renderText() pass while the packet-choice beat
// is live; the surface stays hidden (data-visible="false") off-beat.
const routeRiskChoice = document.querySelector("#routeRiskChoice");
// #1395: served-page container for computeOfferedJobs. renderText()
// stamps one `<button id="job-offer-<jobId>">` per selected job id at
// the packet-offered beat; hidden + cleared off-beat.
const offeredJobs = document.querySelector("#offeredJobs");
// M3-E1 (#2261) — Episode 1 vigil surface. The two tappable vigil
// controls live inside this container (see aftersign/index.html:
// `#lightVigilButton` / `#spareVigilButton`). renderText() flips the
// surface visible at the `io-next-job` beat once the player has
// accepted the red-tag handoff; off-beat the container is hidden.
// The buttons' `click` events dispatch through the document-level
// vigil-click delegate installed below `attachRuntimeInputAdapters`.
const vigilChoice = document.querySelector("#vigilChoice");
const openVigilChoiceButton = document.querySelector("#openVigilChoiceButton");
const vigilChoiceCue = document.querySelector("#vigilChoiceCue");
const vigilActionButtons = vigilChoice?.querySelectorAll("button[data-choice-id]");
let vigilChoiceExpanded = false;
openVigilChoiceButton?.addEventListener("click", () => {
  vigilChoiceExpanded = true;
  openVigilChoiceButton.setAttribute("aria-expanded", "true");
  openVigilChoiceButton.hidden = true;
  vigilChoiceCue.hidden = false;
  vigilActionButtons?.forEach((button) => { button.hidden = false; });
  // #3500: the expanded tray is taller than its opener. Bottom-pinning it
  // left Io's line straddling the fixed top controls on a 390x844 phone, its
  // top rows cut off, so the tray starts just below those controls.
  // #3537: pin the tray itself, not the control above it. Anchoring on
  // View next jobs left Io's older return controls half-visible under the
  // top controls; the vigil tray supersedes that dialogue on this path.
  scrollDialogueToNewestSection(vigilChoice, { alignStart: true, clearTopChrome: true });
});
const deliverButton = document.querySelector("#deliverButton");
const soundButton = document.querySelector("#soundButton");
const resetButton = document.querySelector("#resetButton");
const cancelResetButton = document.querySelector("#cancelResetButton");
const movePad = document.querySelector("#movePad");
const movePadKnob = document.querySelector("#movePadKnob");
const impactBurstOverlay = document.querySelector("#recognitionImpactBurst");
// #2986: created before boot awaits /player-memory so the orchestrator's
// early #soundButton listener buffers a tap landing in that window.
// Getters are only called after wireSoundButton(), once boot has finished.
const presentationOrchestrator = createPresentationOrchestrator({
  document,
  window,
  impactBurstOverlay,
  soundButton,
  getAudioController: () => getAudioController(),
  getMusicState: () => state._runtime.audio,
  renderTextDeps: {
    get AFTERSIGN_IO_FIRST_SCENE_DIALOGUE() {
      return AFTERSIGN_IO_FIRST_SCENE_DIALOGUE;
    },
    get AFTERSIGN_IO_LINES() {
      return AFTERSIGN_IO_LINES;
    },
    get IO_RETURN_TONE_OPTIONS() {
      return IO_RETURN_TONE_OPTIONS;
    },
    get IO_VOICE() {
      return IO_VOICE;
    },
    get PACKET_CHOICE_AFFORDANCE() {
      return PACKET_CHOICE_AFFORDANCE;
    },
    get SEAL_EXPLANATION() {
      return SEAL_EXPLANATION;
    },
    get SECOND_ACTION() {
      return SECOND_ACTION;
    },
    get acknowledgeRouteButton() {
      return acknowledgeRouteButton;
    },
    get aftersignPacketRecallLine() {
      return aftersignPacketRecallLine;
    },
    get aftersignPacketRecallToken() {
      return aftersignPacketRecallToken;
    },
    get aftersignRouteRiskToJobTone() {
      return aftersignRouteRiskToJobTone;
    },
    get aftersignVerticalSlice() {
      return aftersignVerticalSlice;
    },
    set aftersignVerticalSlice(value) {
      aftersignVerticalSlice = value;
    },
    get applyAftersignJobOfferActionFeel() {
      return applyAftersignJobOfferActionFeel;
    },
    get applyJobOfferChoiceFeedback() {
      return applyJobOfferChoiceFeedback;
    },
    get applyPhoneOfferLayout() {
      return applyPhoneOfferLayout;
    },
    get armIoReturnActionFeedbackOnce() {
      return armIoReturnActionFeedbackOnce;
    },
    get armJobOfferFeel() {
      return armJobOfferFeel;
    },
    get attachJobOfferPressFeedback() {
      return attachJobOfferPressFeedback;
    },
    get buildMloopJobOfferSignature() {
      return buildMloopJobOfferSignature;
    },
    get choose() {
      return choose;
    },
    get chooseAftersignJobOfferCopy() {
      return chooseAftersignJobOfferCopy;
    },
    get chooseIoLedgerLine() {
      return chooseIoLedgerLine;
    },
    get deliverButton() {
      return deliverButton;
    },
    get deliveryForAftersignJob() {
      return deliveryForAftersignJob;
    },
    get dialogueController() {
      return dialogueController;
    },
    get findAftersignNpcMemoryRecallLine() {
      return findAftersignNpcMemoryRecallLine;
    },
    get getAftersignIoPacketReturnLine() {
      return getAftersignIoPacketReturnLine;
    },
    get getAftersignIoRouteReturnLine() {
      return getAftersignIoRouteReturnLine;
    },
    get getAftersignStoryState() {
      return getAftersignStoryState;
    },
    get getIoReturningSessionRecognitionLines() {
      return getIoReturningSessionRecognitionLines;
    },
    get getMloopAvailableAction() {
      return getMloopAvailableAction;
    },
    get hasLiveMaudChoices() {
      return hasLiveMaudChoices;
    },
    get ioLedgerLine() {
      return ioLedgerLine;
    },
    get ioMemoryResponseLinesFor() {
      return ioMemoryResponseLinesFor;
    },
    get ioPacketReturnLine() {
      return ioPacketReturnLine;
    },
    get ioSecondPacketPointerChoiceId() {
      return ioSecondPacketPointerChoiceId;
    },
    set ioSecondPacketPointerChoiceId(value) {
      ioSecondPacketPointerChoiceId = value;
    },
    get jobOfferController() {
      return jobOfferController;
    },
    get jobOrchestrator() {
      return jobOrchestrator;
    },
    get lastRenderedBeat() {
      return lastRenderedBeat;
    },
    set lastRenderedBeat(value) {
      lastRenderedBeat = value;
    },
    get line() {
      return line;
    },
    get markStateDirty() {
      return markStateDirty;
    },
    get offeredJobs() {
      return offeredJobs;
    },
    get openVigilChoiceButton() {
      return openVigilChoiceButton;
    },
    get orraHasDialogueFloor() {
      return orraHasDialogueFloor;
    },
    set orraHasDialogueFloor(value) {
      orraHasDialogueFloor = value;
    },
    get orraPaybackActionForDelivery() {
      return orraPaybackActionForDelivery;
    },
    get orraPaybackEndingBeat() {
      return orraPaybackEndingBeat;
    },
    get orraPaybackLabel() {
      return orraPaybackLabel;
    },
    get packetButton() {
      return packetButton;
    },
    get persistAuthoritative() {
      return persistAuthoritative;
    },
    get playIoReturnLineFeedback() {
      return playIoReturnLineFeedback;
    },
    get playIoReturnLineTactileFeedback() {
      return playIoReturnLineTactileFeedback;
    },
    get playJobOfferAcknowledgementFeel() {
      return playJobOfferAcknowledgementFeel;
    },
    get playJobOfferConfirm() {
      return playJobOfferConfirm;
    },
    get playJobOfferFocusFeedback() {
      return playJobOfferFocusFeedback;
    },
    get playJobOfferTapHaptic() {
      return playJobOfferTapHaptic;
    },
    get playRouteRiskConfirmFeedback() {
      return playRouteRiskConfirmFeedback;
    },
    get recordRouteRun() {
      return recordRouteRun;
    },
    get rememberedSkippedRoute() {
      return rememberedSkippedRoute;
    },
    get renderAftersignIoLoopAffordance() {
      return renderAftersignIoLoopAffordance;
    },
    get renderIoRoundVoice() {
      return renderIoRoundVoice;
    },
    get renderJobAcceptedAcknowledgement() {
      return renderJobAcceptedAcknowledgement;
    },
    get renderMaudBellArchiveEntry() {
      return renderMaudBellArchiveEntry;
    },
    get renderReturnRecognition() {
      return renderReturnRecognition;
    },
    get renderRouteRiskChoice() {
      return renderRouteRiskChoice;
    },
    get renderTerminalEndingControls() {
      return renderTerminalEndingControls;
    },
    get renderText() {
      return renderText;
    },
    get resolveAftersignRememberingNpcDialogue() {
      return resolveAftersignRememberingNpcDialogue;
    },
    get resolveIoReturnVoice() {
      return resolveIoReturnVoice;
    },
    get routeChoice() {
      return routeChoice;
    },
    get routeChoiceLabel() {
      return routeChoiceLabel;
    },
    get routeMemoryConfirmation() {
      return routeMemoryConfirmation;
    },
    set routeMemoryConfirmation(value) {
      routeMemoryConfirmation = value;
    },
    get routeMemoryConfirmationDeliveryId() {
      return routeMemoryConfirmationDeliveryId;
    },
    set routeMemoryConfirmationDeliveryId(value) {
      routeMemoryConfirmationDeliveryId = value;
    },
    get routeRiskChoice() {
      return routeRiskChoice;
    },
    get routeRiskLabelsForDelivery() {
      return routeRiskLabelsForDelivery;
    },
    get scrollDialogueToNewestSection() {
      return scrollDialogueToNewestSection;
    },
    get secondActionFromMemory() {
      return secondActionFromMemory;
    },
    get selectMloopJobCopy() {
      return selectMloopJobCopy;
    },
    get servedIoDialogue() {
      return servedIoDialogue;
    },
    get servedMloopDivergenceKey() {
      return servedMloopDivergenceKey;
    },
    get setTextContentIfChanged() {
      return setTextContentIfChanged;
    },
    get skipRouteButton() {
      return skipRouteButton;
    },
    get stampAftersignBeat() {
      return stampAftersignBeat;
    },
    get stampAftersignChoice() {
      return stampAftersignChoice;
    },
    get stampIoRouteReturnLine() {
      return stampIoRouteReturnLine;
    },
    get stampIoSecondPacketPointer() {
      return stampIoSecondPacketPointer;
    },
    get stampJobOfferData() {
      return stampJobOfferData;
    },
    get stampPacketRecallLine() {
      return stampPacketRecallLine;
    },
    get stampRouteMemoryConfirmation() {
      return stampRouteMemoryConfirmation;
    },
    get state() {
      return state;
    },
    get stateReadout() {
      return stateReadout;
    },
    get syncIoLine() {
      return syncIoLine;
    },
    get syncReturnToneSurfaces() {
      return syncReturnToneSurfaces;
    },
    get vigilActionButtons() {
      return vigilActionButtons;
    },
    get vigilChoice() {
      return vigilChoice;
    },
    get vigilChoiceCue() {
      return vigilChoiceCue;
    },
    get vigilChoiceExpanded() {
      return vigilChoiceExpanded;
    },
    set vigilChoiceExpanded(value) {
      vigilChoiceExpanded = value;
    },
  },
});
// Target-loss FEEL wire (#1723): single DOM-write funnel driven by the
// packet-intent active edge. On active→inactive the aim reticle snaps
// to its neutral transform in the SAME frame (no residue) and the
// prompt fades linearly to 0 across the 100ms envelope from
// `targetLossFeedbackAt`. Duplicated declarations from prior drafts
// (three `syncTargetLossFeedback`, two `aimReticle`, two
// `targetLossPrompt`, plus a stale `#reticle` query that never
// resolved) collapsed into this one block — ES modules parse-error
// on duplicate `const`, and the served page black-screened until
// this fold. See #1726 review.
const aimReticle = document.querySelector("#aimReticle");
const targetLossPrompt = document.querySelector("#targetLossPrompt");
let lastHadTargetMs = null;
let targetLossFirstFramePending = false;
// The target-loss envelope must use the monotonic runtime clock,
// not a pointer event timestamp (whose origin differs by browser).
// Stamp that clock at the release edge: waiting for the next rAF to arm
// the envelope makes a cold SwiftShader renderer begin the 100ms fade
// late, leaving the prompt visible after the e2e's 400ms budget.
const syncTargetLossFeedback = (nowMs, hasTarget) => {
  if (hasTarget) {
    lastHadTargetMs = nowMs;
    if (aimReticle) {
      aimReticle.style.transform = "translate3d(0, 0, 0) scale(1)";
      aimReticle.dataset.targetLossActive = "false";
    }
    if (targetLossPrompt) targetLossPrompt.style.opacity = "0";
    return;
  }
  if (lastHadTargetMs === null) return;
  const feedback = targetLossFeedbackAt(
    targetLossElapsedMs(lastHadTargetMs, nowMs, targetLossFirstFramePending),
  );
  targetLossFirstFramePending = false;
  if (aimReticle) {
    aimReticle.style.transform = `translate3d(${feedback.reticleOffsetX}px, ${feedback.reticleOffsetY}px, 0) scale(${feedback.reticleScale})`;
    aimReticle.dataset.targetLossActive = String(feedback.active);
  }
  if (targetLossPrompt) {
    targetLossPrompt.style.opacity = String(feedback.promptOpacity);
  }
  if (!feedback.active) {
    lastHadTargetMs = null;
  }
};

const CONFIRM_FEEDBACK = INTERACTION_CONFIRM_FEEL;
const MEMORY_RECOGNITION_FEEDBACK = IO_RECOGNITION_BEAT_FEEDBACK;
const FAILURE_FEEDBACK = DEFAULT_FAILURE_STING_FEEL;
const MOVEMENT = DEFAULT_PLAYER_MOVEMENT_FEEL;
const MOBILE_MOVE_PAD = DEFAULT_MOBILE_MOVE_PAD_FEEL;

// Live read of the OS/browser reduced-motion preference. The CSS half of
// this contract already exists — index.html:402 gates the failure-sting
// overlay's shake keyframes under `@media (prefers-reduced-motion: reduce)`.
// The JS half was the gap #1188 addresses: `failureStingEnvelopeAt` grew
// a `{ reducedMotion }` option that zeroes wobble/cameraKick/hudShake
// (keeping flash + hudDrop for a crisp acknowledgement), but no call
// site was passing it, so the shipped Three.js camera/HUD offsets still
// shook on reduced-motion users.
//
// The reader is factored out (aftersign/src/reducedMotionPreference.js)
// so it can CACHE the current answer and subscribe to the MediaQueryList's
// `change` event — that's how DevTools "Emulate CSS media feature" toggles
// land mid-run without re-querying matchMedia (and allocating a new
// MediaQueryList) every frame. The factory also guards SSR / jsdom
// environments where matchMedia may be missing, so the boot path stays
// safe under the pure/typecheck bundles that import main.js transitively.
const reducedMotionPreference = createReducedMotionPreference();
const prefersReducedMotion = () => reducedMotionPreference.read();

const params = new URLSearchParams(window.location.search);
const slot = params.get("slot") || "local";
const storageKey = `aftersign:kiosk-slice:${slot}`;
const sessionId = `session-${slot}`;
// #3120: sealed + acknowledged deliveries in a row that earn Io's
// trusted-courier offers. Kept past the deliveries the Episode 1 and
// round-two routes play, so those keep the completed offer set.
const TRUSTED_COURIER_SEALED_STREAK = 4;
const breakMode = window.__FLAGSHIP_BREAK_MODE || params.get("breakMode") || "";

const clone = (value) => JSON.parse(JSON.stringify(value));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Io's trust posture is a pure function of the delivery outcome
// (#564 test #1 asserts it; Phase 3 #566 grows the rest of npcs.io):
// sealed -> trusted-seal, opened -> useful-breach, unknown -> untested.
const trustPostureForOutcome = (outcome) =>
  outcome === "sealed" ? "trusted-seal" : outcome === "opened" ? "useful-breach" : "untested";

// Per-visitor identity (aftersign/src/playerIdentity.ts). This id is the
// save's capability token: every real visitor mints their own
// unguessable id instead of sharing one hard-coded save. Local dev/test
// hosts keep the legacy fixed id unless `?identity=visitor` is passed;
// `?player=<id>` is an explicit override. See the module header.
const bootstrapPlayerId = resolvePlayerId({
  params,
  hostname: window.location.hostname,
  getStorage: () => window.localStorage,
}).id;
// The boot session (src/runtime/bootSession.js) owns the authoritative
// restore and the player-memory read for this id; main.js injects the
// browser boundaries below.
// PR #1642 follow-up (Soren's second REQUEST_CHANGES). The prior
// `.catch(() => null)` swallowed EVERY boot-read failure silently —
// which is exactly the trap the migration is supposed to close.
// Cold slot is still a null (server returns 404 → `readAuthoritativeSave`
// resolves to null without throwing), so the null-guard downstream
// keeps working. The remaining branch — a REAL fetch or server
// error — now surfaces on `console.error`, which Playwright specs
// can capture via `page.on("console", ...)` to diagnose a silent
// boot regression instead of watching two slots hydrate identical
// empty state and reporting "divergence failed".
// #2819: a real boot-read failure (not a cold-slot 404 → null) is the
// player-reachable path to the load-failure notice. The boot tail shows
// `#loadFailureNotice` with its retry button instead of silently
// presenting an empty slice as if no save existed.
const reportBootReadFailure = (err, context) => {
  // eslint-disable-next-line no-console
  console.error(
    "[aftersign boot] readAuthoritativeSave failed — booting with empty state",
    { ...context, error: err?.message ?? String(err) },
  );
};
const bootSession = createBootSession({
  playerId: bootstrapPlayerId,
  readAuthoritativeSave,
  readPlayerMemory,
  slot,
  onSaveReadFailure: reportBootReadFailure,
});
const { stored, bootLoadFailed, isContinuingSession } = await bootSession.restoreSave();

const startScreen = document.querySelector("#startScreen");
const startScreenMessage = document.querySelector("#startScreenMessage");
const beginButton = document.querySelector("#beginButton");
const startGatedSurfaces = document.querySelectorAll("[data-start-gated]");

if (isContinuingSession) {
  startScreenMessage.textContent = "Continuing — Io remembers you and the delivery you left in motion.";
  beginButton.textContent = "Resume the shift";
}

const dismissStartScreen = () => {
  startScreen.hidden = true;
  startGatedSurfaces.forEach((surface) => surface.removeAttribute("data-start-gated"));
};

beginButton.addEventListener("click", dismissStartScreen);

// Automated browsers (navigator.webdriver) drive the HUD directly from boot;
// the existing served specs predate the start card. They skip it unless the
// URL opts in with ?start=1 (the start-screen spec does). Players never run
// under webdriver, so every real visit sees the card.
if (navigator.webdriver === true && params.get("start") !== "1") {
  dismissStartScreen();
}

// Recognition facts are owned by player-memory, independently of the full
// authoritative save. An unavailable endpoint never blocks a playable boot.
const durableIoMemory = await bootSession.loadDurableIoMemory((err) => {
  // Non-fatal by design: warn (not error) under a non-boot prefix so the
  // e2e boot-error filter ("[aftersign boot]" console.error) never trips
  // when a preview deploy has no /player-memory route (404).
  // eslint-disable-next-line no-console
  console.warn("[aftersign player-memory] read unavailable; using save memory", err);
});
const packetIntent = new PacketIntentController();

// #2446 — module-scoped slice state that tracks the third
// remembering NPC's red-tag delivery flag. Hydrated from the stored
// save on cold boot (`stored?.redTagDeliveredToThirdNpc` is the
// optional field `verticalSliceDurableSave.ts` writes), then flipped
// through `recordAftersignThirdNpcRedTagDelivery` by `deliverPacket`
// when the completing delivery is the red-tag one. The resolver and
// surface are consumed by the render block below (search
// "#aftersignRedTagRecipientLine") so the four modules PR #2449
// edited are now transitively reachable from `aftersign/main.js`.
let aftersignVerticalSlice = (() => {
  const fresh = createAftersignVerticalSliceState();
  return stored && stored.redTagDeliveredToThirdNpc === true
    ? recordAftersignThirdNpcRedTagDelivery(fresh)
    : fresh;
})();

const orraMemoryFromStored = coerceOrraRecognitionMemory(stored?.npcs?.orra?.memory);
const orraLineFromStored = selectOrraRecognitionLine(orraMemoryFromStored);

const state = {
  slug: "aftersign",
  scene: {
    // Contract-canonical scene identity (e2e-shared asserts these —
    // #564 Phase 1; the old dev id "io-kiosk-rainline" predated the
    // shared contract and nothing else referenced it).
    id: "io-night-post-kiosk",
    act: "act-1-seal",
    // Flipped true once listeners + first render are wired (boot tail)
    // — the harness's "safe to drive input" signal.
    ready: false,
    // Shared restore guard — covers BOTH a real `page.reload()` (which
    // lands here, not in `reloadFromSave`) AND the first authoritative
    // hydration. See `restoreFlagshipBeat` for why a legacy
    // `packet-delivered` + `packet.delivered=false` pair must be
    // remapped to `packet-choice` instead of projecting the later
    // recognition fork over an undelivered player.
    beat: restoreFlagshipBeat({
      savedBeat: stored?.beat,
      packetDelivered: Boolean(stored?.packet?.delivered),
    }),
  },
  story: {
    currentNpcId: null,
    memoryBeat: null,
    offeredJobs: [],
    // M3-E1 (#2261): hydrate the committed ending from the durable save
    // so a fresh context on the same slot restores the ending card.
    endingId: typeof stored?.story?.endingId === "string" ? stored.story.endingId : null,
    endingCause: typeof stored?.story?.endingCause === "string" ? stored.story.endingCause : null,
    // Act II's terminal card is independent of the Episode One ending.
    // Restore only the known ids so malformed legacy saves reopen Maud's beat.
    maudBellArchiveEndingId:
      stored?.story?.maudBellArchiveEndingId === "maud-bell-archive-lit"
      || stored?.story?.maudBellArchiveEndingId === "maud-bell-archive-dark"
        ? stored.story.maudBellArchiveEndingId
        : null,
    // #2754: restore the name chosen at Maud's archive so the restored
    // card shows it instead of the fallback name.
    maudBellArchiveName:
      typeof stored?.story?.maudBellArchiveName === "string" && stored.story.maudBellArchiveName.trim()
        ? stored.story.maudBellArchiveName
        : null,
    // PR #2845 review: the Unlit Door stays open across a reload.
    maudBellArchiveDoorOpen: stored?.story?.maudBellArchiveDoorOpen === true,
    doorChoice:
      ["keep-official-record", "protect-private-lie", "hang-new-sign"].includes(stored?.story?.doorChoice)
        ? stored.story.doorChoice
        : null,
    // #2878: Io's final Act III line depends on the FIRST packet's seal.
    // `state.packet` and Io's memory are overwritten by later deliveries,
    // so the first outcome is recorded once and saved separately.
    firstPacketSealed:
      typeof stored?.story?.firstPacketSealed === "boolean" ? stored.story.firstPacketSealed : null,
    // A sealed packet is the boot default, not evidence that the player chose
    // to preserve it. Only a committed packet gesture may authorize seal memory.
    firstPacketInteracted: stored?.story?.firstPacketInteracted === true,
    // A confirmed fresh start keeps the replay's first recognition cold,
    // including if the page reloads before the player answers Io.
    freshStartRecognition: stored?.story?.freshStartRecognition === true,
    episodeTwoNightPost: stored?.story?.episodeTwoNightPost === true,
    episodeTwoActOneEnded: stored?.story?.episodeTwoActOneEnded === true,
    // Episode 2 acceptance is its own durable fact. A delivery id names the
    // job's destination; it must not make a restored player appear to have
    // accepted the job or chosen Niko's shortcut.
    episodeTwoAcceptedJobId:
      typeof stored?.story?.episodeTwoAcceptedJobId === "string"
        ? stored.story.episodeTwoAcceptedJobId
        : null,
    nikoShortcutAnswer:
      stored?.story?.nikoShortcutAnswer === NIKO_SHORTCUT_CHOICES.TAKE
      || stored?.story?.nikoShortcutAnswer === NIKO_SHORTCUT_CHOICES.REFUSE
        ? stored.story.nikoShortcutAnswer
        : null,
    // #3055 — the Unaddressed Child's exact answer is durable; the
    // whitelist matches persistence.js so an unknown value never leaks
    // from a tampered save into the Act I ending card's named line.
    unaddressedChildAnswer:
      stored?.story?.unaddressedChildAnswer === "i-dont-know"
      || stored?.story?.unaddressedChildAnswer === "i-know-where-to-begin"
        ? stored.story.unaddressedChildAnswer
        : null,
    episodeTwoActTwoContinued: stored?.story?.episodeTwoActTwoContinued === true,
    // #3587 — the saved step past the first door (whitelisted ids only).
    episodeTwoFirstDoorStep: isFirstDoorStep(stored?.story?.episodeTwoFirstDoorStep)
      ? stored.story.episodeTwoFirstDoorStep
      : null,
  },
  delivery: {
    // #2267: restore the saved job so a reload after "Ask for next job"
    // keeps the red-tag packet instead of falling back to round-1 blue.
    // Old saves (no delivery.id) derive it from the accepted handoff.
    id:
      ["red-tag", "blue-packet", "ledger", "night-transfer", "signed-receipt", ...Object.values(EPISODE_TWO_JOBS).map((job) => job.deliveryId)].includes(stored?.delivery?.id)
        ? stored.delivery.id
        : stored?.player?.secondPacketHandoffAccepted
          ? "red-tag"
          : "blue-packet",
    outcome: stored?.delivery?.outcome || "unknown",
  },
  player: {
    id: bootstrapPlayerId,
    name: stored?.player?.name ?? null,
    flags: {
      io_intro_seen: false,
      ...(stored?.player?.flags ?? {}),
    },
    x: stored?.player?.x ?? -1.8,
    z: stored?.player?.z ?? 1.15,
    // Fresh slots start facing the kiosk (which sits at -z from the
    // player's spawn at z=1.15). facingRadians=π means forward=(0,-1),
    // so the trailing camera lands at z ≈ 1.15 + 6.15 = 7.30 — matches
    // the intended `camera.position.set(0, 2.25, 7.6)` at scene init
    // (no snap on frame one) and satisfies the kiosk-scene-init
    // contract's `cameraRig.position.z > 0` assertion. The old
    // default (0) faced +z, away from the kiosk, and drove the rig
    // to z ≈ -5.0 while the three.js camera sat at +7.6 — reviewer
    // on #772 flagged that snap as the real bug behind the red spec.
    facingRadians: stored?.player?.facingRadians ?? Math.PI,
    // Second deliberate kiosk action (#736 M2-E1). Recorded by
    // the "acknowledge-kiosk" / "skip-kiosk-acknowledge" choices
    // at the packet-choice beat, BEFORE deliver-packet mints the
    // route-attention fact. `null` before the player has decided;
    // deliverPacket() normalizes null→"skipped" at fact-mint time
    // so a player who ignores the second action still lands on the
    // SKIPPED branch (the two-memory shape is invariant; only the
    // route-attention `object` differs).
    secondAction: stored?.player?.secondAction ?? null,
    // Return-tone posture the player struck at `io-return-recognition`
    // (PR #1236 — M-CONTINUE-E1). One of "kind" | "evasive" | "blunt",
    // captured from `data-return-reason` on the tapped recognition
    // button, and consulted by `lineForBeat()` at the following two
    // beats to pick Io's REPLY line and speak the HANDOFF line from
    // `buildIoContinueBeats(reason)`. `null` until the player picks;
    // in that (defensive) case `lineForBeat()` anchors to "evasive"
    // (the middle posture) so a mis-stamped tap doesn't silence Io.
    returnReason: stored?.player?.returnReason ?? null,
    // Route/risk memory fact (#1372 — M-LOOP-E1). Populated when
    // the player taps one of the offered-action buttons stamped by
    // `renderRouteRiskChoice` during the packet-choice beat; shape
    // is `AftersignRouteRiskMemory` from `routeRiskMemory.ts`
    // ({ lastRoute: "fast" | "safe", succeeded: boolean }) or null
    // before the first pick. Piggybacks on the persist payload's
    // `clone(state.player)` (see aftersign/src/runtime/persistence.js
    // :: buildPersistPayload), so the fact round-trips across reload
    // for free — no new persistence branch. `computeOfferedActions`
    // reads it on the next run to diverge the offered-action set.
    routeRisk: stored?.player?.routeRisk ?? null,
    // #2988: which delivery the stored route was run on, so Niko names
    // the authored route label (first-run vs red-tag row).
    routeRiskDeliveryId:
      typeof stored?.player?.routeRiskDeliveryId === "string"
        ? stored.player.routeRiskDeliveryId
        : null,
    // #2811 review: the job the player tapped at packet-offered keys
    // Io's second-delivery return line (redTagReturnAcknowledgement).
    // It rides the persist payload's clone(state.player); hydrate it
    // here so a reload at io-return-recognition keeps the job-keyed line.
    selectedJobOfferId:
      typeof stored?.player?.selectedJobOfferId === "string"
        ? stored.player.selectedJobOfferId
        : null,
    // Set by the visible "Take the second packet" choice. The next offer
    // board uses this durable handoff marker to keep Io's red-tag route in
    // view instead of silently replacing the job at the round boundary.
    secondPacketHandoffAccepted: Boolean(stored?.player?.secondPacketHandoffAccepted),
    // #2577: the explicit acceptance fact for the Episode 1 ending. Set
    // ONLY by the visible "Take the second packet" (`accept-second-packet`)
    // tap. Distinct from `secondPacketHandoffAccepted`, which
    // `ask-for-next-job` also arms so delivery.id / the round-two board /
    // restore fallbacks keep the red-tag job identity. Strict `=== true`
    // so legacy saves without the field never claim an acceptance.
    // A save that already committed the TRUE ending (pre-#2577) keeps it:
    // that cause was the recorded outcome, so reload must not rewrite it.
    redTagAccepted:
      stored?.player?.redTagAccepted === true
      || stored?.story?.endingCause === "sealed-and-tagged",
    // #2597: persist the first visible second-packet choice; the ending
    // recall must name what this player actually tapped.
    redTagFirstTap:
      stored?.player?.redTagFirstTap === "take-second-packet"
        || stored?.player?.redTagFirstTap === "ask-what-changed"
        ? stored.player.redTagFirstTap
        : null,
    redTagDeliveredToSaintOrra: stored?.player?.redTagDeliveredToSaintOrra === true,
    // The action Orra made available after the red-tag delivery. This is
    // persisted with the player record, so a reload cannot turn one ending
    // route into the other through browser-local state.
    orraPaybackAction: stored?.player?.orraPaybackAction ?? null,
    // A missing field is the audible default, never an inferred mute. The key
    // is stored only while muted, so unmuted saves keep their existing shape.
    ...(stored?.player?.musicMuted === true ? { musicMuted: true } : {}),
  },
  packet: {
    delivered: Boolean(stored?.packet?.delivered),
    route: stored?.packet?.route || null,
    sealed: stored?.packet?.sealed ?? true,
    deliveredAt: stored?.packet?.deliveredAt || null,
  },
  npcs: {
    io: {
      // Accept both persist-payload shapes: flat top-level `memory`
      // (what `buildPersistPayload` writes today) AND nested
      // `npcs.io.memory` (what `applyRestoredState` reads at ~3613
      // and what an authoritative seed produced by an older slot
      // writer may carry). Without the fallback a payload that only
      // carries the nested shape hydrates empty memory here, and
      // `offeredJobsMemoryFromIoMemory(state.npcs.io.memory)` at
      // packet-offered render time collapses to `undefined` even
      // though the seed round-trip GET showed a non-empty array —
      // the "seeded slots hydrate identical offered-actions" failure
      // Soren pinned on PR #1642.
      // Ownership (#2612): the authoritative save is the source of truth
      // for recognition memory whenever it carries any. Player-memory is a
      // best-effort replica whose writes may fail (quota / 429), so it is
      // only a FALLBACK when the save has no memory — a stale replica can
      // never override a fresher committed save.
      // #2766: player-memory is per-player, not per-slot — a cold slot
      // (no save) must not inherit another slot's facts.
      memory: selectBootIoMemory({ stored, durableIoMemory }),
      lastLine: null,
      lastLineMemoryRefs: [],
      returnGreeting: selectIoReturnGreeting(coerceLastSeenBucket(stored?.save?.lastSeenBucket)),
    },
    orra: {
      memory: orraMemoryFromStored,
      lastLine: lineCopyForOrraLineId(orraLineFromStored.lineId),
      lastLineId: orraLineFromStored.lineId,
      // Mirrors npcs.io.lastLineMemoryRefs (docs/flagship/story-state-contract.md
      // §"npcs.io.lastLineMemoryRefs"): the ids the shipped line CITES, so the
      // served-page e2e (aftersign/e2e/orra-served-recognition.spec.ts, M-ORRA-E1
      // done-gate #1173) can assert Orra recognized the vigil action by reference
      // instead of by English text. On first-contact/no-memory this is [];
      // on the recognition line it carries the ORRA_RETURN_LINE_BY_ACTION[action]
      // id (e.g. "orra_return_lit_vigil"). Kept in lockstep with lastLineId at
      // every mint/select/restore/reset site below.
      lastLineMemoryRefs: orraLineFromStored.lineId === ORRA_FIRST_CONTACT_LINE_ID
        ? []
        : [orraLineFromStored.lineId],
    },
  },
  // `lastSeenBucket` is deliberately a four-value UTC period, never a raw
  // timestamp. Existing saves safely begin with null and acquire a bucket on
  // their next authoritative save.
  save: {
    ...(stored?.save
      ? { ...emptySave(), ...stored.save, dirty: false, authority: "server" }
      : stored ? { ...emptySave(), authority: "server" } : emptySave()),
    lastSeenBucket: coerceLastSeenBucket(stored?.save?.lastSeenBucket),
  },
  movement: {
    input: { x: 0, z: 0, source: "none", active: false },
    velocityX: 0,
    velocityZ: 0,
    lastStepMs: 0,
    lastVelocityMetersPerSecond: 0,
    fixedStepsLastFrame: 0,
    droppedStepMs: 0,
    contract: { ...MOVEMENT },
    mobilePad: {
      active: false,
      input: { x: 0, z: 0, knobX: 0, knobY: 0, magnitude: 0 },
      feel: { ...MOBILE_MOVE_PAD },
    },
  },
  cameraRig: null,
  interaction: {
    lastAction: null,
    lastPointer: null,
    kioskPulse: 0,
    confirmCount: 0,
    confirmStartedAt: null,
    failureStartedAt: null,
    confirmFeedback: {
      ...CONFIRM_FEEDBACK,
      active: false,
      remainingMs: 0,
    },
    // Live amplitudes for the recognition-beat camera envelope. Kept in
    // state (not the const) so the harness can zero them via
    // setRecognitionCameraEnvelope and prove the durable beat reports
    // MEASURED motion, not canned contract literals.
    recognitionFeedback: {
      ...MEMORY_RECOGNITION_FEEDBACK,
    },
    // Snippet-authored feel cue that came with the SELECTED
    // recognition-beat line — mirrored here so the harness / dev
    // overlays can read the exact ms/degrees/alphas that drove the
    // DOM envelope this beat. Null off-beat; populated by
    // syncIoLine() when state.scene.beat === "io-return-recognition"
    // from the SAME snippet that supplied `lastLine` + `lastLineMemoryRefs`
    // (one snippet, one truth — no drift between line, refs, and feel).
    // Consumed by:
    //   1. `--io-recognition-*` CSS custom properties (documentElement),
    //      which the served surface reads to drive camera-dolly /
    //      vignette / bloom / line-reveal envelopes;
    //   2. window.__game.npcs.io.lastLineFeelCue (see publishState) —
    //      the e2e io-recognition-dialogue-snippets spec asserts the
    //      shipped tier's numbers against the snippet contract.
    recognitionSnippetFeelCue: null,
    failureFeedback: {
      ...FAILURE_FEEDBACK,
      active: false,
      remainingMs: 0,
      kind: null,
    },
    packetIntent: packetIntent.snapshot(),
    // Post-release verdict from evaluatePacketIntent (sample-stream
    // helper, sibling to the live controller). The controller owns the
    // frame-by-frame outcome pinned by the 450/14 e2e; this field is
    // the OFF-LINE reduction of the same gesture — one open/preserve/
    // cancel verdict + reason + measured (elapsedMs, dragPx). Populated
    // by `packetRelease`; null until the first gesture completes and
    // reset on `packetIntent.reset()`. Exposed on `window.__game` so
    // the harness / dev overlays can inspect what the pure evaluator
    // said about the gesture the controller just committed — divergence
    // between the two is a feel-drift signal.
    packetIntentEvaluation: null,
    // Post-beat analytic feel report (#1127/#1134) — null while a beat
    // runs or before the first beat; authored-feel peaks + framesDuringBeat
    // published at beat end.
    recognitionBeatReport: null,
  },
  _runtime: {
    audio: {
      unlocked: false,
      ambientStarted: false,
      ambientState: "idle",
      musicStarted: false,
      musicMuted: false,
      musicState: "idle",
      interactionMuted: stored?.player?.musicMuted === true,
      lastCue: null,
      lastCueAt: null,
    },
  },
};

// #3393 AC-4: a red-tag packet exposes the same visible sealed action on
// fresh and restored paths; the post-tap receipt names that action.
if (state.delivery.id === "red-tag" && packetButton) {
  packetButton.textContent = "Keep the seal";
  packetButton.dataset.packetJob = "red-tag";
}

let statePublishVersion = 0;
let publishedStateVersion = -1;
let kioskSceneInitContract = null;

// Pointer-to-render probe state (SHIPPED consumer of
// `./src/inputAcknowledgeLatency.ts`). `pendingPointerIntents` maps
// pointerId → the `performance.now()` at which the real DOM
// `pointerdown` fired; `pointerLatencySamples` is the running report;
// `worstPointerLatencySample` keeps the max `deltaMs` seen this
// session so a regression stays loud even after a good sample lands
// after it. `pointerFrameBudgetMs` is 16.7 (one 60Hz frame, physically
// honest — the primitive's default rounds this to 16, so a 16ms
// sample lands INSIDE the budget with room for the fractional third).
//
// This is the "played, not driven" half of the contract: `pointerdown`
// on the served surface writes into `pendingPointerIntents`, and the
// render tick drains anything pending after `composer.render()` so
// every real tap the player performs is measured against the one-
// frame promise. The `window.__game.input.markPointerIntent /
// markPointerRendered` methods are the harness-side entry points that
// let a vitest spec exercise the same seam without dispatching a real
// PointerEvent — same primitive, same report shape.
// Frame-critical pointer bookkeeping lives outside the flagship runtime so
// input capture and render acknowledgement can be profiled independently.
// The public window.__game report remains the established projection.
const pointerToRenderLatency = createPointerToRenderLatencyRuntime(16.7);
const resetPointerToRenderLatency = () => pointerToRenderLatency.reset();
const markPointerIntent = (input) => pointerToRenderLatency.markIntent(input);
const markPointerRendered = (input) => pointerToRenderLatency.markRendered(input);
const drainPointerIntentsForRenderedFrame = (renderedAtMs) =>
  pointerToRenderLatency.acknowledgeRenderedFrame(renderedAtMs);
const getPointerToRenderLatencyReport = () => pointerToRenderLatency.report();

// #957: Io's returning-session boot line. Computed once at boot (below,
// after `visibilitychange` wiring) from the durable delivery-outcome
// and route-attention memory facts, then consulted by `lineForBeat` so
// the render path speaks the returning line — not the fresh "clean
// handoff" copy — until the player advances past the persisted boot
// beat. Once `state.scene.beat` diverges from `ioReturningBootBeat`
// (e.g. after "return-to-io" transitions to `io-return-recognition`),
// this override drops out and the beat's own verbatim line wins.
let ioReturningBootLine = null;
let ioReturningBootBeat = null;
let ioSecondPacketResponseLine = null;
// Transient presentation, owned by the accepted choice (not a DOM event).
let ioSecondPacketPointerChoiceId = null;
// True while Saint Orra holds the dialogue floor (set by choose() on
// "meet-orra" / "return-to-orra"); renderText() reads it to swap #line
// to Orra's lastLine. Must be declared — an undeclared read throws.
let orraHasDialogueFloor = false;

// Recompute the returning-session boot override from the CURRENT state
// (memory facts + scene beat). Called at module init AND from
// reloadFromSave()'s restore branch — before this was shared, only a
// real page reload re-armed the override, so the in-page
// input.forceReload() of a delivered save landed at packet-delivered
// speaking the fresh "clean handoff" line instead of recognizing the
// returning player (flagship-reload-beat-regression :258 red on main).
const armReturningSessionBootLine = (delivered) => {
  ioReturningBootLine = null;
  ioReturningBootBeat = null;
  if (!delivered) {
    return;
  }
  // Per the #957 contract above: the returning line never overrides
  // beats that already speak their own memory-minted copy. Originally
  // this guard only skipped `io-return-recognition`, but PR #1234 made
  // `choose-return-tone` durably persist `return-tone-choice` (via
  // forceSave), and `io-next-job` is reachable from a reload right
  // after — both beats own their verbatim REPLY / HANDOFF lines out
  // of `buildIoContinueBeats(reason)`. Without extending the skip
  // list, a reload at either persisted beat would arm the boot
  // override and clobber the beat's own line with the returning
  // recognition copy (Soren PR #1238 review).
  if (
    state.scene.beat === "io-return-recognition"
    || state.scene.beat === "return-tone-choice"
    || state.scene.beat === "io-next-job"
  ) {
    return;
  }
  const outcomeFact = state.npcs.io.memory.find(
    (fact) => fact?.kind === "delivery-outcome",
  );
  // #2437 false-memory guard. A route-attention axis is meaningful
  // only when `state.player.secondAction` records an explicit kiosk
  // tap. `memoryFacts()` now omits that fact when no action was chosen;
  // this boot-time gate also prevents legacy saves from being promoted
  // into an accusation. Scope note: #2336 landed a second
  // `persistAuthoritative()` inside `deliverPacket()`'s 1180ms
  // setTimeout, which moves the authoritative restore target to
  // `io-return-recognition` for most sessions — that beat is in the
  // skip list above and the gate here never runs. The gate still
  // used to matter for a reload racing BEFORE the 1180ms second write
  // commits (restoring `packet-delivered`). Since #2747 the shared
  // `restoreFlagshipBeat` guard promotes every delivered
  // `packet-delivered` save to `io-return-recognition` on BOTH restore
  // paths, so neither that race nor
  // `packet-delivered-cold-boot-affordance.spec.ts` (which drops the
  // 1180ms callback to reproduce it) reaches this gate any more. The
  // gate now runs only for legacy/hand-seeded saves whose restored
  // beat is not in the skip list above.
  const committedSecondAction = state.player.secondAction;
  const rememberedSecondAction = secondActionFromMemory(state.npcs.io.memory);
  const bootRouteAttention =
    committedSecondAction === SECOND_ACTION.DONE
      ? "listened"
      : committedSecondAction === SECOND_ACTION.SKIPPED
        && rememberedSecondAction === SECOND_ACTION.SKIPPED
        ? "skipped"
        : undefined;
  ioReturningBootLine = outcomeFact
    ? chooseIoReturningSessionLine({
        packetOutcome: outcomeFact.object,
        routeAttention: bootRouteAttention,
      })
    : chooseIoReturningSessionLine({});
  ioReturningBootBeat = state.scene.beat;
};

// Vite's default MODE values are `development` / `production` / `test`;
// the FlagshipGameSurface contract (docs/flagship/story-state-contract.md
// + e2e-shared/flagshipStoryStateContract.ts:88) narrows to the shorter
// `dev` / `prod` / `test`. Map here so `build.mode` is contract-shaped
// regardless of how vite was invoked (dev server, preview, or an
// explicit --mode override).
const buildMode = (() => {
  const rawMode = import.meta.env.MODE;
  if (rawMode === "production") return "prod";
  if (rawMode === "development") return "dev";
  if (rawMode === "test" || rawMode === "dev" || rawMode === "prod") return rawMode;
  // Unknown custom mode — treat as dev so the surface stays inside the
  // contract union rather than leaking a raw vite value.
  return "dev";
})();

const markStateDirty = () => {
  statePublishVersion += 1;
};

const setTextContentIfChanged = (node, value) => {
  if (node.textContent !== value) {
    node.textContent = value;
  }
};

let audioController;
const getAudioController = () => {
  audioController ??= createAftersignAudioController({
    state,
    markStateDirty,
    publishState,
    confirmFeedback: CONFIRM_FEEDBACK,
    interactionConfirmSting: AFTERSIGN_INTERACTION_CONFIRM_STING,
    jobOfferConfirmAudio: JOB_OFFER_CONFIRM_AUDIO,
    onMusicStateChange: (musicState) => presentationOrchestrator.syncMusicButton(musicState),
    onMusicPreferenceChange: () => {
      // `forceSave` is initialized after the controller factory. Delay this
      // callback until the input event has completed that module setup.
      queueMicrotask(() => { void forceSave(); });
    },
  });
  return audioController;
};

const NIGHT_POST_DOOR_LABELS = {
  "keep-official-record": "Keep the official record",
  "protect-private-lie": "Protect the private lie",
  "hang-new-sign": "Hang a new sign",
};

const lineForBeat = () => {
  const episodeTwoActOne = resolveEpisodeTwoActOneOrchestration({
    beat: state.scene.beat,
    story: state.story,
    delivery: state.delivery,
  });
  const dialogueBranch = selectDialogueBranch({
    episodeTwoActOne,
    story: state.story,
  });
  // #3032 — Act II beat gate runs BEFORE the episodeTwoActOneEnded gate so a
  // reload that restores an Act II beat renders the opening, not the Act I
  // ending card (which still has `episodeTwoActOneEnded === true` beneath it).
  if (dialogueBranch.kind === "act-two-opening") {
    if (typeof document !== "undefined") {
      renderEpisodeTwoActOneOrchestration({
        doc: document,
        ending: episodeTwoActOne.ending,
        actTwoOpening: episodeTwoActOne.actTwoOpening,
        onUnaddressedChildAnswer: async (answerId) => {
          if (state.story.unaddressedChildAnswer) return;
          state.story.unaddressedChildAnswer = answerId;
          markStateDirty();
          const persisted = await persistAuthoritative({ dirty: true });
          if (!persisted && state.story.unaddressedChildAnswer === answerId) {
            state.story.unaddressedChildAnswer = null;
            markStateDirty();
          }
          renderText();
          publishState();
        },
        onReplayActTwo: async () => {
          state.story.unaddressedChildAnswer = null;
          state.story.episodeTwoActTwoContinued = false;
          state.story.episodeTwoFirstDoorStep = null;
          markStateDirty();
          await persistAuthoritative({ dirty: true });
          renderText();
          publishState();
        },
        // #3587 — step through the first door, then choose what to do with
        // the letter there. Each step is saved authoritatively and rolled
        // back if the save rejects, so the control stays retryable.
        onFirstDoorStep: async (step) => {
          if (!isFirstDoorStep(step)) return;
          const previous = state.story.episodeTwoFirstDoorStep ?? null;
          if (step === "through" ? previous !== null : previous !== "through") return;
          state.story.episodeTwoFirstDoorStep = step;
          markStateDirty();
          const persisted = await persistAuthoritative({ dirty: true });
          if (!persisted && state.story.episodeTwoFirstDoorStep === step) {
            state.story.episodeTwoFirstDoorStep = previous;
            markStateDirty();
          }
          renderText();
          publishState();
        },
        onContinueBeyondActTwo: async () => {
          if (state.story.episodeTwoActTwoContinued) return;
          state.story.episodeTwoActTwoContinued = true;
          markStateDirty();
          const persisted = await persistAuthoritative({ dirty: true });
          if (!persisted && state.story.episodeTwoActTwoContinued) {
            state.story.episodeTwoActTwoContinued = false;
            markStateDirty();
          }
          renderText();
          publishState();
        },
      });
      scrollDialogueToNewestSection(document.getElementById("episodeOneEnding"));
    }
    state.npcs.io.lastLine = "";
    return "";
  }
  if (dialogueBranch.kind === "act-one-ending") {
    if (typeof document !== "undefined") {
      renderEpisodeTwoActOneOrchestration({
        doc: document,
        ending: episodeTwoActOne.ending,
        onContinueToActTwo: () => {
          advanceToActTwoOpening();
        },
      });
      scrollDialogueToNewestSection(document.getElementById("episodeOneEnding"));
    }
    state.npcs.io.lastLine = "";
    return "";
  }
  const nightPostLine = runNightPostBeat({
    document: typeof document !== "undefined" ? document : undefined,
    state,
    renderNightPost,
    nightPostDoorLabels: NIGHT_POST_DOOR_LABELS,
    job: episodeTwoActOne.job,
    markStateDirty,
    persistAuthoritative,
    renderText,
    publishState,
    scrollDialogueToNewestSection,
  });
  if (nightPostLine !== null) return nightPostLine;
  if (state.player.orraPaybackAction === "leave-name-with-orra") {
    const resolvedEnding = resolveEpisodeOneEnding({
      packetSealed: firstPacketSealedForIoFinal() ?? state.packet.sealed,
      redTagCarried: state.player.redTagAccepted === true,
      vigilAction: latestOrraRecognitionMemory(state.npcs.orra.memory)?.action,
    });
    if (typeof document !== "undefined" && !orraEndingCardIsCurrent(document)) {
      // PR #3467 F1: `reset` is the snapshot-restore harness fn; as a click
      // handler it receives a MouseEvent and takes the restore path, so
      // Replay must call resetSliceSave() directly. #3491: Replay keeps the
      // player's music choice.
      document.getElementById("saintOrraReturnNeed")?.remove();
      renderEpisodeOneEnding(document, resolvedEnding, {
        onReplayEpisodeOne: () => resetSliceSave({ keepMusic: true }),
        terminal: {
          title: "End of Episode 1",
          line: "The Bell Archive path is closed on this run. Replay Episode 1 to carry the name there.",
        },
      });
      scrollDialogueToNewestSection(document.getElementById("episodeOneEnding"));
    }
    publishEpisodeOneEndingToWindowGame(typeof window !== "undefined" ? window : undefined, resolvedEnding);
    state.npcs.io.lastLine = "";
    return "";
  }
  // Ending cards remain DOM-owned composition concerns.
  if (dialogueBranch.kind === "maud-ending") {
    if (
      typeof document !== "undefined"
      && !hasLiveMaudChoices(document)
      && !maudEndingCardIsCurrent(document)
    ) {
      renderMaudBellArchive(document, {
        storedName: state.player.name,
        endingId: state.story.maudBellArchiveEndingId,
        endingName: state.story.maudBellArchiveName,
        doorOpen: state.story.maudBellArchiveDoorOpen === true,
        doorChoice: state.story.doorChoice,
        ioFinalDialogue: resolveIoFinalDialogue({
          packetSealed: firstPacketSealedForIoFinal(),
          doorChoice: state.story.doorChoice,
          bellArchiveName: state.story.maudBellArchiveName,
          bellArchiveEndingId: state.story.maudBellArchiveEndingId,
        }),
        onOpenDoor: () => { void choose("open-unlit-door"); },
        onChooseDoor: (choiceId) => { void choose(choiceId); },
        onBeginEpisodeTwo: state.story.doorChoice ? beginEpisodeTwo : undefined,
      });
    }
    state.npcs.io.lastLine = "";
    return "";
  }
  if (dialogueBranch.kind === "episode-one-ending") {
    // The ending names the blue packet: read its recorded seal, not the
    // live packet (accepting the red tag resets that to sealed).
    const resolvedEnding = resolveEpisodeOneEnding({
      packetSealed: firstPacketSealedForIoFinal() ?? state.packet.sealed,
      redTagCarried: state.player.redTagAccepted === true,
      vigilAction: latestOrraRecognitionMemory(state.npcs.orra.memory)?.action,
    });
    if (typeof document !== "undefined" && !hasLiveMaudChoices(document)) {
      renderEpisodeOneEnding(document, resolvedEnding);
      // The ending is appended beneath the completed Act I dialogue. Pin its
      // bottom into the bounded HUD panel so phone players can read the whole
      // card without manually swiping.
      scrollDialogueToNewestSection(document.getElementById("episodeOneEnding"));
      renderSaintOrraEndingRecall();
    }
    publishEpisodeOneEndingToWindowGame(typeof window !== "undefined" ? window : undefined, resolvedEnding);
    state.npcs.io.lastLine = "";
    return "";
  }
  return resolveIoDialogue({
    beat: state.scene.beat,
    packet: state.packet,
    player: state.player,
    npcs: state.npcs,
    deliveryId: state.delivery.id,
    redTagAccepted: state.player.redTagAccepted === true,
    firstPacketInteracted: state.story.firstPacketInteracted === true,
    returningBootLine: ioReturningBootLine,
    returningBootBeat: ioReturningBootBeat,
    secondPacketResponseLine: ioSecondPacketResponseLine,
    breakMode,
    defaultOfferLine: IO_DEFAULT_OFFER_LINE,
    // #3513: the red tag is a new job. A route run on the blue packet
    // must not be narrated as the red tag's route; with no route tapped on
    // this job, fall back to the red tag's own delivery-complete line.
    routeOutcomeLine: (routeRisk, lastAction) =>
      state.delivery.id === "red-tag"
      && state.player.routeRiskDeliveryId !== "red-tag"
        ? null
        : aftersignRouteOutcomeLine(routeRisk, lastAction, state.delivery.id),
    deliveryCompleteLine: aftersignDeliveryCompleteLine,
    continueBeats: buildIoContinueBeats,
    memoryResponseLines: ioMemoryResponseLinesFor,
    memoryRecallLine: (remembers) => findAftersignNpcMemoryRecallLine({ npcId: "io", remembers })?.line ?? null,
    nextJobPrompt: servedIoDialogue.nextJobPrompt,
    secondPacketAcknowledgement: servedIoDialogue.secondPacketAcknowledgement,
    recognitionDialogue: selectIoRecognitionDialogue,
    // A completed blue-seal decision is authoritative even if an older save
    // lacks its Io-memory fact. Never fall back to the pre-decision offer
    // reminder after that decision. "Decision made" = a delivery is on
    // record, or the courier already answered Io at the return (the
    // io-next-job → deliver-packet loop resets packet.delivered, but
    // returnReason survives). A fresh slot has neither, so it keeps the
    // default first offer.
    offerLine: (memory, offers, returnReason) => resolveIoRoundOfferLine({
      memory,
      offers,
      returnReason,
      packetDelivered: state.packet.delivered,
      packetSealed: state.packet.sealed,
    }),
    jobOffers: selectIoJobOffers,
    offersMemory: offeredJobsMemoryFromIoMemory,
    redTagReturnAcknowledgement: servedIoDialogue.redTagReturnAcknowledgement,
  });
};

const memoryFacts = () => {
  const outcome = state.packet.sealed ? "sealed" : "opened";
  // A packet outcome is a record of a deliberate blue-packet choice. A fresh
  // packet defaults to sealed, which must not be mistaken for that choice.
  const firstPacketInteracted = state.story.firstPacketInteracted === true;
  // A route-attention fact is a record of a deliberate kiosk choice.
  // Absence of that tap must not be normalized into an "I ran early"
  // confession: the skipped fact is valid only when the player chose it.
  const secondAction = state.player.secondAction;
  return {
    packetOutcomeFact: firstPacketInteracted
      ? buildPacketOutcomeMemoryFact({ outcome, sessionId })
      : null,
    secondActionFact: secondAction === SECOND_ACTION.DONE || secondAction === SECOND_ACTION.SKIPPED
      ? buildSecondActionMemoryFact({ secondAction, sessionId })
      : null,
  };
};

// A committed played save supersedes any earlier failed write, so clear
// the polite retry notice as soon as the server accepts a snapshot.
const onAuthoritativeSaveSuccess = async () => {
  setSaveFailureNotice(false, { authoritative: true });
  // The full snapshot is already committed. Memory replication must not make
  // that successful player-visible save reject when its endpoint is unavailable.
  await writePlayerMemory({
    playerId: state.player.id,
    facts: { ioMemory: clone(state.npcs.io.memory) },
  }).catch((err) => {
    // eslint-disable-next-line no-console
    console.warn("[aftersign player-memory] write failed; save already committed", err);
  });
};
const persistence = createPersistenceOrchestrator({
  storage: window.localStorage,
  storageKey,
  state,
  slot,
  clone,
  markStateDirty,
  writeAuthoritativeSave,
  getRedTagDeliveredToThirdNpc: () =>
    aftersignVerticalSlice.redTagDeliveredToThirdNpc === true,
  getLastSeenBucket: () => lastSeenBucketForDate(),
  onAuthoritativeSaveFailure: () => {
    setSaveFailureNotice(true, { authoritative: true });
    renderText();
    publishState();
  },
  onAuthoritativeSaveSuccess,
});
const { buildPersistPayload, persist, persistAuthoritative } = persistence;

// Apply an authored per-tier feel cue (or clear it) as CSS custom
// properties on documentElement.  These `--io-recognition-*` vars are
// READ by concrete CSS rules in aftersign/index.html — the ones added
// alongside this writer in PR #1139 (Mara's review):
//   • body::after — vignette overlay opacity = vignetteAlpha, fade
//     transition uses lineRevealDelayMs + lineRevealDurationMs + easing
//   • .panel — transform composes translateZ(cameraDollyCm * 0.6px) +
//     rotateY(cameraYawDegrees) with the existing haptic-scale, and
//     box-shadow's warm ring is modulated by bloomAlpha
//   • .panel + .line — transition timing reads the reveal window vars
//   • .hud — background transition reads durationMs (envelope-wide)
// One snippet, one truth: the tier the dialogue selector chose drives
// the numbers the shipped surface consumes.  This is NOT the older
// `--recognition-*` namespace (sign-glow / seal-glow / warmth /
// rain-rim-alpha / haptic-scale) written by recognition-dom-feedback.js
// — that's the runtime feedback envelope; the io-recognition-* vars
// carry the AUTHORED-per-tier motion values.
// Off-beat we zero them so nothing bleeds out of the beat.
const applyIoRecognitionFeelCueVars = (cue) => {
  const root = document.documentElement;
  if (!cue) {
    root.style.setProperty("--io-recognition-duration-ms", "0ms");
    root.style.setProperty("--io-recognition-camera-dolly-cm", "0");
    root.style.setProperty("--io-recognition-camera-yaw-deg", "0");
    root.style.setProperty("--io-recognition-vignette-alpha", "0");
    root.style.setProperty("--io-recognition-bloom-alpha", "0");
    root.style.setProperty("--io-recognition-bloom-ring-alpha", "0");
    root.style.setProperty("--io-recognition-line-reveal-delay-ms", "0ms");
    root.style.setProperty("--io-recognition-line-reveal-duration-ms", "0ms");
    root.style.setProperty("--io-recognition-easing", "linear");
    return;
  }
  const reducedMotion = prefersReducedMotion();
  root.style.setProperty(
    "--io-recognition-duration-ms",
    `${reducedMotion ? 0 : cue.durationMs}ms`,
  );
  root.style.setProperty(
    "--io-recognition-camera-dolly-cm",
    `${reducedMotion ? 0 : cue.cameraDollyCm}`,
  );
  root.style.setProperty(
    "--io-recognition-camera-yaw-deg",
    `${reducedMotion ? 0 : cue.cameraYawDegrees}`,
  );
  root.style.setProperty("--io-recognition-vignette-alpha", `${cue.vignetteAlpha}`);
  root.style.setProperty("--io-recognition-bloom-alpha", `${cue.bloomAlpha}`);
  // Pre-resolve the warm-ring alpha (bloomAlpha * 3.6, clamped) so the
  // .panel box-shadow can consume a plain number in legacy rgba().
  // calc() inside a color function's alpha slot invalidates the whole
  // box-shadow declaration on engines that reject it — the recurring
  // bloom-regex CI failure on PR #1139. Resolving here keeps the CSS
  // grammar-safe on every engine.
  root.style.setProperty(
    "--io-recognition-bloom-ring-alpha",
    `${Math.min(1, cue.bloomAlpha * 3.6)}`,
  );
  root.style.setProperty(
    "--io-recognition-line-reveal-delay-ms",
    `${reducedMotion ? 0 : cue.lineRevealDelayMs}ms`,
  );
  root.style.setProperty(
    "--io-recognition-line-reveal-duration-ms",
    `${reducedMotion ? 0 : cue.lineRevealDurationMs}ms`,
  );
  root.style.setProperty("--io-recognition-easing", cue.easing);
};

const feelCueEqual = (a, b) => {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.durationMs === b.durationMs
    && a.holdFrames === b.holdFrames
    && a.cameraDollyCm === b.cameraDollyCm
    && a.cameraYawDegrees === b.cameraYawDegrees
    && a.vignetteAlpha === b.vignetteAlpha
    && a.bloomAlpha === b.bloomAlpha
    && a.lineRevealDelayMs === b.lineRevealDelayMs
    && a.lineRevealDurationMs === b.lineRevealDurationMs
    && a.easing === b.easing
  );
};

const syncIoLine = () => {
  // At the recognition beat, line / memoryRefs / feelCue are all
  // minted from the SAME snippet the dialogue module selected — one
  // source of truth per tier. Deep-recall (both delivery-outcome AND
  // route-attention remembered) carries two refs; returning carries
  // one; first-meeting carries zero. Only at this beat does a feelCue
  // exist; off-beat it's null and the CSS envelope zeroes out.
  let nextMemoryRefs = [];
  let nextFeelCue = null;
  let nextLine;
  if (state.story.maudBellArchiveEndingId) {
    // PR #2660 F1: Maud's choice is made (and saved) ON the
    // io-return-recognition beat, so a restored slot never reaches the
    // `else` branch below. Check the durable Act II result first so a
    // fresh context renders the saved card instead of the recognition
    // line + Maud's choice controls.
    nextLine = lineForBeat();
  } else if (state.scene.beat === "io-return-recognition") {
    const rememberedSealed = state.packet.sealed;
    const speakAsSealed = breakMode === "wrong-io-line" ? !rememberedSealed : rememberedSealed;
    // The reset marker is persisted with the replay. Keep the first replay
    // recognition cold across a reload until the player deliberately answers Io.
    const freshStartRecognition = state.story.freshStartRecognition === true;
    const selected = selectIoRecognitionDialogue({
      playerId: state.player.id,
      packetSealed: !freshStartRecognition && state.story.firstPacketInteracted === true
        ? speakAsSealed
        : null,
      memory: !freshStartRecognition && state.story.firstPacketInteracted === true
        ? state.npcs.io.memory
        : [],
    });
    // Red-tag return keeps its OWN recognition line — do NOT append the
    // red-tag suffix to `selected.line`, because `selected.line` is a
    // sealed/opened BLUE-ROUTE snippet from `RETURNING_LINES` /
    // `DEEP_RECALL_LINES` (ioRecognitionDialogue.ts) and leaks "blue
    // seal" / "blue route" / "broken seal" into `#line` on round-two.
    // That's the exact bite reviewer AI007 flagged on PR #2205 iter-3:
    // #line read `"I remember you: blue seal, unbroken… Red tag
    // delivered to Saint Orra."` on the red-tag return beat.
    //
    // Single-source with `lineForBeat()`'s `io-return-recognition`
    // red-tag branch above — both writers emit the SAME string, so
    // whichever one lands on `#line` first (via `renderText()` reading
    // `lineForBeat()` directly, or via the `state.npcs.io.lastLine`
    // path syncIoLine feeds into) the beat reads identically. This
    // closes the AI008 two-writers-one-assertion race.
    nextLine = state.delivery.id === "red-tag" && state.player.redTagAccepted === true
      ? servedIoDialogue.redTagReturnAcknowledgement(state.player.selectedJobOfferId)
      : selected.line;
    // #3447: the last-seen greeting variation renders in its own sibling
    // (`#ioReturnGreetingLine`, see renderText) so `#line` keeps the
    // packet-outcome acknowledgment verbatim as the primary fact.
    nextMemoryRefs = [...selected.memoryRefs];
    nextFeelCue = { ...selected.feelCue };
    // Return-tone feel — REAL call site (PR #1205 re-review). The
    // `applyReturnToneFeel` window seam defined below is now
    // ACTUALLY INVOKED every time the render path hits the
    // recognition beat, not just re-exported for the harness. The
    // posture is a pure projection of durable state already known
    // at this point:
    //   • !sealed              → "evasive" (curiosity got the packet
    //                            opened — a return that ducks the
    //                            question)
    //   • sealed + listened    → "kind"    (delivered clean AND
    //                            acknowledged the route — soft press)
    //   • sealed + skipped     → "blunt"   (clean handoff, no
    //                            acknowledgement — defiant press)
    // Same three-value axis as `AftersignReturnReason` (see
    // ioVoiceContract.ts + returnToneChoiceFeel.ts), so voice and
    // feel share one token. Firing the same `window.__game`
    // property the harness / e2e drive means the shipped page and
    // the tests can't disagree about what "kind" means on the DOM
    // surface — the seam is proved runnable, not just defined.
    // PR #3395: the return-tone feel is owned by the route-button render
    // (see `syncReturnToneSurfaces`), which stamps only the visible button
    // for the player's committed reason and clears every other shared
    // button, so a relabelled control never keeps it.
  } else {
    nextLine = lineForBeat();
  }
  if (
    state.npcs.io.lastLine !== nextLine
    || state.npcs.io.lastLineMemoryRefs.length !== nextMemoryRefs.length
    || state.npcs.io.lastLineMemoryRefs.some((ref, index) => ref !== nextMemoryRefs[index])
    || !feelCueEqual(state.interaction.recognitionSnippetFeelCue, nextFeelCue)
  ) {
    state.npcs.io.lastLine = nextLine;
    state.npcs.io.lastLineMemoryRefs = nextMemoryRefs;
    state.interaction.recognitionSnippetFeelCue = nextFeelCue;
    applyIoRecognitionFeelCueVars(nextFeelCue);
    if (nextFeelCue) {
      playRecognitionFeedback(line, { reducedMotion: prefersReducedMotion() });
    }
    markStateDirty();
  }
};

const syncPacketIntent = (snapshot = packetIntent.snapshot()) => {
  const progressValue = snapshot.progress.toFixed(3);
  if (document.documentElement.style.getPropertyValue("--packet-progress") !== progressValue) {
    document.documentElement.style.setProperty("--packet-progress", progressValue);
  }
  const ariaValue = Math.round(snapshot.progress * 100).toString();
  if (packetButton.getAttribute("aria-valuenow") !== ariaValue) {
    packetButton.setAttribute("aria-valuenow", ariaValue);
  }

  const currentIntent = JSON.stringify(state.interaction.packetIntent);
  const nextIntent = JSON.stringify(snapshot);
  if (currentIntent !== nextIntent) {
    state.interaction.packetIntent = clone(snapshot);
    markStateDirty();
  }
};

const movementOrchestrator = createMovementOrchestrator({
  state,
  MOVEMENT,
  DEFAULT_KIOSK_CAMERA_RIG,
  normalizeMoveInput,
  createPlayerMovementState,
  stepPlayerMovementModel,
  stepPlayerMovementFixedUpdate,
  stepKioskCameraRigModel,
  createKioskCameraRigState,
  MOBILE_MOVE_PAD,
  checkMobileMovePadFeel,
  checkPlayerMovementFeel,
  createMobileInputController,
  markStateDirty,
  publishState: () => publishState(),
  clone,
});

const { setMoveInput, assertFeelContract, stepMovement, stepMovementFixed, stepCameraRig } = movementOrchestrator;

const publishOrchestrator = createPublishOrchestrator({
  syncIoLine,
  syncPacketIntent,
  getStatePublishVersion: () => statePublishVersion,
  getPublishedStateVersion: () => publishedStateVersion,
  setPublishedStateVersion: (value) => {
    publishedStateVersion = value;
  },
  getKioskSceneInitContract: () => kioskSceneInitContract,
  getImpactBurstParticles: () => impactBurstParticles,
  getRecognitionDomFeedback: () => recognitionDomFeedback,
  deps: {
    get AFTERSIGN_RETURN_TONE_SURFACE_SELECTOR() {
      return AFTERSIGN_RETURN_TONE_SURFACE_SELECTOR;
    },
    get AFTERSIGN_SCENE_TRANSITION_FEEL() {
      return AFTERSIGN_SCENE_TRANSITION_FEEL;
    },
    get AFTERSIGN_TAP_CHOICE_SURFACE_SELECTOR() {
      return AFTERSIGN_TAP_CHOICE_SURFACE_SELECTOR;
    },
    get FLAGSHIP_TAP_CONFIRM_FEEL() {
      return FLAGSHIP_TAP_CONFIRM_FEEL;
    },
    get JOB_OFFER_FEEL() {
      return JOB_OFFER_FEEL;
    },
    get ROUTE_RISK_CONFIRM_FEEL() {
      return ROUTE_RISK_CONFIRM_FEEL;
    },
    get advance() {
      return advance;
    },
    get applyAftersignReturnToneChoiceFeel() {
      return applyAftersignReturnToneChoiceFeel;
    },
    get applyFlagshipTapConfirmFeel() {
      return applyFlagshipTapConfirmFeel;
    },
    get assertAftersignTapChoiceSurfaces() {
      return assertAftersignTapChoiceSurfaces;
    },
    get assertFeelContract() {
      return assertFeelContract;
    },
    get buildIoRecognitionSnippets() {
      return buildIoRecognitionSnippets;
    },
    get buildMode() {
      return buildMode;
    },
    get choose() {
      return choose;
    },
    get clone() {
      return clone;
    },
    get computeOfferedActions() {
      return computeOfferedActions;
    },
    get deliverySnapshotState() {
      return deliverySnapshotState;
    },
    get enableAudio() {
      return enableAudio;
    },
    get forceSave() {
      return forceSave;
    },
    get getPointerToRenderLatencyReport() {
      return getPointerToRenderLatencyReport;
    },
    get markPointerIntent() {
      return markPointerIntent;
    },
    get markPointerRendered() {
      return markPointerRendered;
    },
    get markStateDirty() {
      return markStateDirty;
    },
    get measureTapTargetAdjacency() {
      return measureTapTargetAdjacency;
    },
    get packetMove() {
      return packetMove;
    },
    get packetPress() {
      return packetPress;
    },
    get packetRelease() {
      return packetRelease;
    },
    get packetTick() {
      return packetTick;
    },
    get persistAuthoritative() {
      return persistAuthoritative;
    },
    get recordRouteRun() {
      return recordRouteRun;
    },
    get reloadFromSave() {
      return reloadFromSave;
    },
    get renderOrraFirstNameDialogue() {
      return renderOrraFirstNameDialogue;
    },
    get renderRouteRiskChoice() {
      return renderRouteRiskChoice;
    },
    get reset() {
      return reset;
    },
    get resetPointerToRenderLatency() {
      return resetPointerToRenderLatency;
    },
    get resetSliceSave() {
      return resetSliceSave;
    },
    get routeRiskActionLabel() {
      return routeRiskActionLabel;
    },
    get routeRiskChoice() {
      return routeRiskChoice;
    },
    get sceneOrchestrator() {
      return sceneOrchestrator;
    },
    get setConfirmCameraKick() {
      return setConfirmCameraKick;
    },
    get setMoveInput() {
      return setMoveInput;
    },
    get setRecognitionCameraEnvelope() {
      return setRecognitionCameraEnvelope;
    },
    get state() {
      return state;
    },
    get stepCameraRig() {
      return stepCameraRig;
    },
    get stepMovement() {
      return stepMovement;
    },
    get stepMovementFixed() {
      return stepMovementFixed;
    },
    get trustPostureForOutcome() {
      return trustPostureForOutcome;
    },
    get waitForStoryIdle() {
      return waitForStoryIdle;
    },
  },
});

const publishState = () => publishOrchestrator.publishState();

const { beginEpisodeTwo, maudEndingCardIsCurrent, orraEndingCardIsCurrent, advanceToActTwoOpening, endingHideableControls } = createEpisodeOrchestrator({
  state,
  markStateDirty,
  persistAuthoritative,
  renderText: () => renderText(),
  publishState,
  actTwoOpeningBeats: ACT_TWO_OPENING_BEATS,
  document,
  packetButton,
  routeChoice,
});

const { renderMaudBellArchiveEntry, renderSaintOrraEndingRecall, renderTerminalEndingControls } =
  createTerminalEndingRenderer({
    state,
    document,
    // `choose` is declared later in this module; resolve it at click time
    // (as the inline code did) rather than capturing it at factory setup.
    choose: (choiceId) => choose(choiceId),
    setTextContentIfChanged,
    endingHideableControls,
    routeChoice,
    vigilChoice,
    offeredJobs,
    setOfferTrayVisibility,
  });

let lastRenderedBeat = null;

const renderText = () => presentationOrchestrator.renderText();

function syncReturnToneSurfaces(buttons, committedReason) {
  for (const button of buttons) {
    if (!button) continue;
    const owns = typeof committedReason === "string"
      && !button.hidden
      && button.dataset.returnReason === committedReason;
    if (owns) {
      if (
        !button.hasAttribute("data-aftersign-return-surface")
        || button.dataset.aftersignReturnTone !== committedReason
      ) {
        button.setAttribute("data-aftersign-return-surface", "");
        applyAftersignReturnToneChoiceFeel(button, committedReason);
      }
    } else if (
      button.hasAttribute("data-aftersign-return-surface")
      || button.dataset.aftersignReturnTone
    ) {
      clearAftersignReturnToneChoiceFeel(button);
    }
  }
}

// Beat → AftersignSceneId lookup: `main.js`'s beat vocabulary
// (flagship canonical) maps onto the three-scene axis the
// scene-transition feel spec speaks. `null` = no scene change
// (the resolver early-outs on null → the played surface stays
// still). See the module-import comment above for the mapping
// rationale; keep this table in lockstep with SCENE_ALIGNMENT
// in apps/web/src/aftersign/flagshipSurfaceAlignment.test.ts so
// a beat rename over there reds a real seam here.
const sceneIdForBeat = (beat) => {
  switch (beat) {
    case "arrival":
    case "packet-choice":
    case "packet-offered":
    case "packet-delivered":
      return "kiosk";
    case "io-return-recognition":
    case "return-tone-choice":
    case "io-next-job":
      return "io-return";
    default:
      return null;
  }
};

// Focused scene orchestration owns beat lifecycle and transition routing;
// main.js injects the existing runtime boundaries and authored dialogue resolver.
const sceneOrchestrator = createSceneOrchestrator({
  state,
  canonicalBeat: canonicalFlagshipBeat,
  sceneIdForBeat,
  resolveAndPlayTransition: resolveAndPlayAftersignSceneTransition,
  getTransitionRoot: () => document.querySelector(
    "[data-aftersign-scene-transition-surface]",
  ),
  prefersReducedMotion,
  markStateDirty,
  renderText,
  publishState,
  onBeatChanged: (beat) => {
    if (beat !== "io-next-job") {
      ioSecondPacketResponseLine = null;
      ioSecondPacketPointerChoiceId = null;
    }
  },
});
const setBeat = sceneOrchestrator.setBeat;

const packetOrchestrator = createPacketOrchestrator({
  state,
  markStateDirty,
  registerPacketChoice,
  PACKET_OUTCOME,
  PACKET_INTERACTION_OUTCOME,
  playPacketChoiceIntentFeedback,
  applyPacketFeedback,
  applyPacketButtonCopy,
  feedbackForPacketOutcome,
  // Lazy: triggerFailureFeedback is declared further down this module, so
  // passing the binding directly captures it before initialisation.
  triggerFailureFeedback: (source) => triggerFailureFeedback(source),
  setBeat,
  getPacketButton: () => packetButton,
  window,
});
const {
  commitPacketOutcome,
  maybeTriggerFailureFromOutcome,
  resetPacketGestureLog,
  recordPacketGestureSample,
} = packetOrchestrator;

const publishPacketIntentEvaluation = () => {
  const evaluation = evaluatePacketIntent(
    packetOrchestrator.getPacketGestureLog(),
    DEFAULT_EVALUATE_PACKET_INTENT_THRESHOLDS,
  );
  // Structural equality check so identical repeat gestures don't
  // spam markStateDirty on the hot path.
  const currentSerialized = JSON.stringify(state.interaction.packetIntentEvaluation);
  const nextSerialized = JSON.stringify(evaluation);
  if (currentSerialized !== nextSerialized) {
    state.interaction.packetIntentEvaluation = { ...evaluation };
    markStateDirty();
  }
};

const packetOfferController = createPacketOfferController({
  playPressFeedback: playPacketPressFeedback,
  resetTargetLoss: () => { lastHadTargetMs = null; targetLossFirstFramePending = false; if (targetLossPrompt) targetLossPrompt.style.opacity = "0"; },
  resetGestureLog: resetPacketGestureLog, recordGestureSample: recordPacketGestureSample,
  pressIntent: (input) => packetIntent.press(input),
  setLastOutcome: packetOrchestrator.setLastOutcomeForFailure,
  syncIntent: syncPacketIntent, publishState,
  getState: () => state.interaction.packetIntent,
});

const packetPress = (input) => packetOfferController.input.press(input);

const jobOfferController = createJobOfferController({
  setLastAction: (nextLastAction) => {
    state.interaction.lastAction = nextLastAction;
  },
  incrementConfirmCount: () => {
    state.interaction.confirmCount += 1;
  },
  markStateDirty,
  render: publishState,
  getState: () => state.interaction,
});

// #1701 (Refs #1698) — PREVIEWED is EXCLUDED from "committed" here.
// The pure controller emits PREVIEWED only through `previewRelease(...)`
// for a very-quick glance under `PACKET_INTENT.PREVIEW_MAX_MS`; it is
// NOT a commit (doesn't set `state.packet.sealed`, doesn't advance the
// beat, doesn't flip the copy). Filtering it here keeps the
// `commitPacketOutcome` funnel typed to the two-value SEALED/OPENED
// surface that durable save + mloop memory gate + io returning-session
// lines all consume. The PREVIEWED outcome is handled by
// `applyPacketPreviewFeedback` inside `packetRelease` below — the
// decorative-only render seam.
const isCommittedOutcome = (outcome) =>
  outcome !== null
  && outcome !== undefined
  && outcome !== PACKET_OUTCOME.UNKNOWN
  && outcome !== PACKET_OUTCOME.PREVIEWED;

const packetMove = (input) => {
  recordPacketGestureSample("drag", input);
  const snapshot = packetIntent.move(input);
  syncPacketIntent(snapshot);
  maybeTriggerFailureFromOutcome(snapshot.outcome, "packet-cancelled");
  if (isCommittedOutcome(snapshot.outcome)) commitPacketOutcome(snapshot.outcome);
  publishState();
  return state.interaction.packetIntent;
};

const packetTick = (timeMs) => {
  // Background-open guard: when the tab is hidden the rAF loop pauses,
  // then fires a single catch-up tick on resume. Without hasFocus that
  // tick advances the hold monotonically past HOLD_TO_OPEN_MS and
  // commits OPENED from a gesture the player never actually held —
  // #714's reported bug. Passing hasFocus:false makes the controller
  // freeze progress (openProgressAt) without advancing the hold clock.
  const snapshot = packetIntent.tick(timeMs, { hasFocus: !document.hidden });
  syncPacketIntent(snapshot);
  if (isCommittedOutcome(snapshot.outcome)) commitPacketOutcome(snapshot.outcome);
  publishState();
  return state.interaction.packetIntent;
};

const packetRelease = (input) => {
  // This release is the active→inactive edge. Stamp it with
  // performance.now(), which shares the rAF timestamp's monotonic clock
  // without inheriting the pointer event's clock origin. The envelope then
  // advances in real time even if a cold renderer delays the next frame.
  lastHadTargetMs = performance.now();
  targetLossFirstFramePending = true;
  if (aimReticle) {
    aimReticle.style.transform = "translate3d(0, 0, 0) scale(1)";
    aimReticle.dataset.targetLossActive = "true";
  }
  if (targetLossPrompt) targetLossPrompt.style.opacity = "1";
  recordPacketGestureSample("release", input);
  // #1701 draft 2 (Soren's REQUEST_CHANGES): use `release(...)` here, NOT
  // `previewRelease(...)`. The harness path `choose("keep-sealed")`
  // dispatches a simulated release that lands inside `PREVIEW_MAX_MS`
  // (60ms); routing that through `previewRelease` reclassifies it as
  // PREVIEWED, `isCommittedOutcome` filters it out, `commitPacketOutcome`
  // never fires, and `state.packet.outcome` stays "unknown" — reds the
  // M-WIRE-EINT e2e (`Expected: "sealed" Received: "unknown"`).
  //
  // The PREVIEWED outcome remains a live shipped consumer via TWO seams
  // that DO NOT depend on `packetRelease`:
  //   1. `evaluatePacketChoiceGesture` in `packetChoiceFeel.ts` emits
  //      `feedback: "previewed"` for very-quick taps — this is the
  //      feel-side judge the sibling `packetPreviewFeedback.consumer.test.ts`
  //      drives against the real `#packetButton` (a tap-driven pin on the
  //      shipped element, not a synthetic div).
  //   2. `applyPacketPreviewFeedback` below is still called on every
  //      release so a `previewed` stamp landing via any other seam
  //      (future real-pointer preview path) gets cleared on the next
  //      commit — no stale glance marker on the DOM.
  //
  // The pure `previewRelease(...)` API + its six controller checks stay
  // in `aftersign/src/packetIntent.ts` unchanged: the contract is
  // authored + tested, ready for the real-pointer preview surface to
  // opt in without a second draft on `main.js`.
  const snapshot = packetIntent.release(input);
  // Sample-stream evaluator runs AFTER the controller has committed the
  // frame-by-frame outcome. The controller still owns the live 450/14
  // e2e-pinned feel; this publishes the pure evaluator's summary verdict
  // (open/preserve/cancel + elapsedMs + dragPx + reason) on
  // `state.interaction.packetIntentEvaluation` so the harness can see
  // what the sibling helper said about the same gesture.
  publishPacketIntentEvaluation();
  syncPacketIntent(snapshot);
  // #1701 draft 3 — stamp / clear `data-packet-feedback` on the
  // shipped `#packetButton` element (aftersign/index.html:861) via the
  // FEEL-SIDE judge, not the commit path. The pure controller's
  // `snapshot.outcome` above can only be UNKNOWN/SEALED/OPENED/
  // CANCELLED here (we intentionally called `release()` not
  // `previewRelease()` so M-WIRE-EINT's harness-simulated release
  // still commits SEALED), so keying the stamp off `snapshot.outcome
  // === PREVIEWED` would ALWAYS be false — the dead-code trap Soren
  // called out. Instead we replay the real gesture log through the
  // sibling feel judge `evaluatePacketChoiceGesture`, whose
  // `feedback: "previewed"` verdict fires for any tap under
  // `previewTapMaxMs` (60ms) — the same verdict the sibling
  // `packetPreviewFeedback.consumer.test.ts` drives against the same
  // element. So a real player glance now actually stamps the DOM.
  //
  // Summary shape:
  //   startedOnSeal/endedOnSeal — the release path only fires while
  //     the packet-choice beat is live and the player is holding the
  //     button; the released input by construction landed on the
  //     seal (this is the ONLY release seam that touches #packetButton).
  //   durationMs — release timestamp minus the earliest press sample
  //     in the current attempt (`resetPacketGestureLog` clears it
  //     between attempts, so index 0 is always the current press).
  //   travelPx — the maximum drag distance recorded during the attempt;
  //     if it exceeds `maxCommitTravelPx` the judge treats it as a
  //     drag (feedback: "inspect") and no preview stamp lands.
  //   kind — "drag" when travel exceeds the commit threshold, else
  //     "tap" (a "hold" only matters for the OPEN branch, which
  //     `snapshot.outcome === OPENED` already commits through the
  //     existing SEALED/OPENED path — the preview branch is
  //     tap-only).
  // Decorative-only (no state mutation), wrapped in try/catch so a
  // fresh DOM never black-screens on a missing element or a
  // degenerate log.
  try {
    const packetGestureLog = packetOrchestrator.getPacketGestureLog();
    const press = packetGestureLog[0];
    let previewPhase = "cleared";
    if (press && press.action === "press") {
      let travelPx = 0;
      for (const sample of packetGestureLog) {
        const dx = sample.x - press.x;
        const dy = sample.y - press.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > travelPx) travelPx = d;
      }
      const durationMs = Math.max(0, input.timeMs - press.timeMs);
      const kind =
        travelPx > DEFAULT_PACKET_CHOICE_FEEL.maxCommitTravelPx ? "drag" : "tap";
      const decision = evaluatePacketChoiceGesture({
        kind,
        durationMs,
        travelPx,
        startedOnSeal: true,
        endedOnSeal: true,
      });
      if (decision.feedback === "previewed") previewPhase = "previewed";
    }
    applyPacketPreviewFeedback(packetButton, previewPhase);
  } catch { /* decorative */ }
  maybeTriggerFailureFromOutcome(snapshot.outcome, "packet-cancelled");
  if (isCommittedOutcome(snapshot.outcome)) commitPacketOutcome(snapshot.outcome);
  publishState();
  return state.interaction.packetIntent;
};

const routeChoiceController = createRouteChoiceController({
  getState: () => state,
  setState: ({ packetSealed, beat }) => {
    // #3083: an explicit keep/open choice is a packet interaction, even when
    // keeping the seal leaves `packet.sealed` unchanged.
    if (!state.packet.delivered && state.story.firstPacketInteracted !== true) {
      state.story.firstPacketInteracted = true;
      markStateDirty();
    }
    if (packetSealed !== null) {
      state.packet.sealed = packetSealed;
      markStateDirty();
    }
    setBeat(beat);
  },
});

// #2823: choices that are legitimately offered AFTER the Episode 1 ending
// card renders (the Saint Orra red-tag recall and the Maud / bell-archive
// handoff live inside or beside #episodeOneEnding). Every other story
// choice is terminal-blocked so a late tap cannot revive a prior beat.
// PR #2880 F1: Act II's terminal card (maudBellArchiveEndingId) still accepts
// the Unlit Door and its three door choices. POST_ENDING_CHOICE_IDS is gated
// on Act I's endingId, which is null in Act II, so these need their own pass.
const ACT_TWO_DOOR_CHOICE_IDS = new Set([
  "open-unlit-door",
  "keep-official-record",
  "protect-private-lie",
  "hang-new-sign",
]);
const POST_ENDING_CHOICE_IDS = new Set([
  "carry-red-tag-to-saint-orra",
  "carry-name-to-bell-archive",
  "leave-name-with-orra",
  "open-unlit-door",
  "return-to-orra",
  // A returning session (after reload) visits Io again; the ending card
  // does not freeze later sessions (flagship-surface-contract M-ORRA-E1).
  "return-to-io",
  "choose-return-tone",
]);

const choose = async (choiceId) => {
  // Both ending cards are terminal. Maud's card deliberately leaves the
  // Unlit Door available, but no stale control from an earlier beat may
  // replace its recorded bell outcome after the name choice has committed.
  const hasCompletedEnding = Boolean(
    state.story.endingId || state.story.maudBellArchiveEndingId,
  );
  if (
    hasCompletedEnding
    && !(state.story.maudBellArchiveEndingId && ACT_TWO_DOOR_CHOICE_IDS.has(choiceId))
    && !(state.story.endingId && POST_ENDING_CHOICE_IDS.has(choiceId))
  ) {
    // A terminal ending can render while the last choice's pointer sequence is
    // still in flight. Restore the Act I terminal beat only; Act II's card is
    // rendered from its durable ending id on the recognition beat.
    if (state.story.endingId && state.scene.beat !== "episode-one-ending") {
      setBeat("episode-one-ending");
      publishState();
    }
    return;
  }

  // Non-Orra choices still release the floor (prior behavior). Only the
  // Orra branches below GRANT it, so an Orra id rejected/handled by the
  // route controller can no longer grab the floor.
  if (choiceId !== "meet-orra" && choiceId !== "return-to-orra") {
    orraHasDialogueFloor = false;
  }
  if (routeChoiceController.input.choose(choiceId)) return;

  if (choiceId === "deliver-packet") {
    if (state.scene.beat === "io-next-job") {
      ioSecondPacketResponseLine = null;
      state.packet = {
        delivered: false,
        route: null,
        sealed: true,
        deliveredAt: null,
      };
      // Io's armed handoff (or an explicit "Take the second packet" tap)
      // starts the red tag. #3292: a job offer tapped AFTER this, on the
      // packet-offered tray, swaps an unaccepted red tag for the chosen
      // errand's blue packet (see the job-offer tap handler).
      state.delivery = {
        id: state.player.redTagAccepted === true
          || state.player.secondPacketHandoffAccepted
          ? "red-tag"
          : "blue-packet",
        outcome: "unknown",
      };
      state.player.secondAction = null;
      clearVisibleRouteSelections();
      if (packetButton) {
        if (state.delivery.id === "red-tag") {
          packetButton.textContent = "Keep the seal";
          packetButton.dataset.packetJob = "red-tag";
        } else {
          packetButton.textContent = "Blue packet";
          packetButton.dataset.packetJob = "blue-packet";
        }
      }
      // #1395: the next-packet loop is a NEW packet-tap gesture, not a
      // route-choice re-run. `ask-for-next-job` → `io-next-job` →
      // `deliver-packet` here must re-enter at `packet-offered` (the
      // fresh packet-tap beat), NOT `packet-choice` (the post-tap
      // route-memory fork). Routing back into `packet-choice` skipped
      // the packet-tap surface — which is where the completed-set
      // job-offer UI has to land for a returning player. See
      // #1393 / #1395 for the full trace.
      setBeat("packet-offered");
      markStateDirty();
      // #3404: after a long-way first delivery, Io's extra recall line makes
      // the round-two tray taller than a 390x844 phone, and Deliver packet
      // opened below the fold. Pin it into view as the tray reveals, the
      // same way a job-offer tap does; a no-op when the page already fits.
      scrollDialogueToNewestSection(deliverButton);
      // #2911 follow-up: persist the round-two `packet-offered` beat to
      // the authoritative store. Without this save the Worker keeps the
      // `io-next-job` park written by `ask-for-next-job`, so a hard
      // navigation that loses localStorage restores round one's park
      // instead of the round-two completed-branch tray. Covered by
      // aftersign/e2e/aftersign-round-two-packet-offered-worker-restore.spec.ts.
      await forceSave();
      publishState();
      return;
    }
    deliverPacket("contract-input");
    return;
  }

  if (choiceId === "return-to-io") {
    await advance();
    return;
  }

  if (choiceId === "acknowledge-kiosk" || choiceId === "skip-kiosk-acknowledge") {
    // #736 M2-E1: the SECOND deliberate kiosk action. Only valid at
    // the packet-choice beat — before deliver-packet mints the
    // route-attention fact. Recording it later would arrive AFTER
    // the fact is stamped and would lie about the fact's object.
    // The beat stays "packet-choice"; this is a durable player-input
    // flag, not a beat transition.
    if (state.scene.beat !== "packet-choice") {
      return;
    }
    const next = choiceId === "acknowledge-kiosk"
      ? SECOND_ACTION.DONE
      : SECOND_ACTION.SKIPPED;
    // Keep the commitment on the exact visible control the player touched.
    // `renderText()` intentionally leaves this selection state intact while
    // packet-choice remains active, so the response survives the next frame.
    const selectedRouteButton = choiceId === "acknowledge-kiosk"
      ? acknowledgeRouteButton
      : skipRouteButton;
    const unselectedRouteButton = choiceId === "acknowledge-kiosk"
      ? skipRouteButton
      : acknowledgeRouteButton;
    selectedRouteButton.setAttribute("aria-pressed", "true");
    selectedRouteButton.dataset.aftersignSelected = "true";
    selectedRouteButton.style.backgroundColor = "rgba(31, 91, 120, 0.92)";
    selectedRouteButton.style.borderColor = "rgba(173, 242, 255, 0.95)";
    unselectedRouteButton.setAttribute("aria-pressed", "false");
    delete unselectedRouteButton.dataset.aftersignSelected;
    unselectedRouteButton.style.backgroundColor = "";
    unselectedRouteButton.style.borderColor = "";
    if (state.player.secondAction !== next) {
      state.player.secondAction = next;
      markStateDirty();
      // #2225: re-run the label writer so the tapped button's text
      // flips to its past-tense receipt in the same frame the
      // inline bg/border/aria-pressed stamp lands. Without this
      // call the label update waits until the next rAF-driven
      // renderText — on a cold phone that reads as a stale "I
      // listened" riding under the warm selected tile.
      renderText();
      publishState();
    }
    return;
  }

  const orraAction = actionForOrraChoice(choiceId);
  if (orraAction) {
    const nextRevision = state.save.revision + 1;
    const nextFact = buildOrraRecognitionMemoryFact({
      playerId: state.player.id,
      action: orraAction,
      sessionId,
      revision: nextRevision,
    });
    state.save.revision = nextRevision;
    state.npcs.orra.memory = [nextFact];
    // Keep Orra's spoken surface in lockstep with her memory at the
    // mint site — and route the chosen action through the canonical
    // action→line map so `light-vigil`/`spare-vigil` can never bypass
    // `ORRA_RETURN_LINE_BY_ACTION[action]`.
    state.npcs.orra.lastLineId = ORRA_RETURN_LINE_BY_ACTION[orraAction];
    state.npcs.orra.lastLine = lineCopyForOrraLineId(state.npcs.orra.lastLineId);
    // #1173 done-gate: cite the return-line id as the served refs so the
    // aftersign/e2e/orra-served-recognition.spec.ts can prove Orra
    // recognized the vigil action by REFERENCE (not by English text).
    state.npcs.orra.lastLineMemoryRefs = [state.npcs.orra.lastLineId];
    // Both visible vigil choices commit a vigil outcome (story.endingId), but
    // the rendered card is the non-terminal "Saint Orra's vigil" card: play
    // continues through the red tag, the Bell Archive and the Unlit Door
    // before "End of Episode 1" (#3545). Lighting the vigil is the player's
    // visible acceptance of Orra's red tag, while sparing it commits the
    // distinct mercy outcome. The canonical forceSave() below persists either.
    if (choiceId === "light-vigil") {
      state.player.redTagAccepted = true;
    }
    if (choiceId === "light-vigil" || choiceId === "spare-vigil") {
      const ending = resolveEpisodeOneEnding({
        packetSealed: firstPacketSealedForIoFinal() ?? state.packet.sealed,
        redTagCarried: state.player.redTagAccepted === true,
        vigilAction: orraAction,
      });
      state.story.endingId = ending.id;
      state.story.endingCause = ending.cause ?? null;
      setBeat("episode-one-ending");
      // The ending card is the terminal spoken surface; clear all earlier
      // beat-owned copy immediately because no later render is guaranteed
      // after this choice commits the ending.
      state.npcs.io.lastLine = "";
      state.npcs.io.lastLineMemoryRefs = [];
      document.querySelector("[data-aftersign-packet-choice-affordance]")?.remove();
      stampIoSecondPacketPointer(document, null, "");
      if (ioLedgerLine) {
        ioLedgerLine.textContent = "";
        ioLedgerLine.setAttribute("data-io-ledger-fact", "");
      }
      renderEpisodeOneEnding(document, ending);
      // The ending is appended beneath the completed Act I dialogue. Pin its
      // bottom into the bounded HUD panel so phone players can read the whole
      // card without manually swiping.
      scrollDialogueToNewestSection(document.getElementById("episodeOneEnding"));
      renderSaintOrraEndingRecall();
      // Stamp `story.endingId` + `story.endingCause` onto window.__game
      // so #2259's consumer spec (and the sibling tap-driven e2e) can
      // read the shipped ending by id without reaching into DOM text.
      // #2261's acceptance: "Expose story.endingId on window.__game
      // snapshots so tests can assert on it (read-only)." We do this
      // in two places — here, so the live run surfaces it immediately
      // after the ending beat, and in lineForBeat()'s ending branch,
      // so a reloaded run also lands with the field published once
      // the beat is re-spoken.
      publishEpisodeOneEndingToWindowGame(
        typeof window !== "undefined" ? window : undefined,
        ending,
      );
    }
    markStateDirty();
    await forceSave();
    publishState();
    return;
  }

  if (choiceId === "meet-orra") {
    // `meet-orra` is retained as the normal adapter target for the rendered
    // first-contact control; it is not an assertion-surface-only test hook.
    orraHasDialogueFloor = true;
    // M-ORRA-E1 (#1173) — the visible `#meetOrraButton` dispatches this
    // first-contact choice through the same canonical adapter as the vigil
    // controls. We only stamp the first-contact line id — no memory fact
    // (that's the vigil action's job), no story.endingId mutation (that's
    // `light-vigil`'s job alone).
    //
    // M3-E1 note (PR #2265 iter-6 — Soren AI006): the M3-E1
    // tap-played ending spec `episode-one-ending-served.spec.ts`
    // does NOT dispatch `meet-orra`. The vigil tray's render gate
    // (renderText) is `isNextJobBeat && !endingId` — no `meet-orra`
    // prerequisite and, since #2577, no acceptance prerequisite — so
    // the ending spec goes straight from the io-next-job beat into
    // `#lightVigilButton`. This branch persists
    // only to keep `orra-served-recognition.spec.ts` reachable.
    //
    // Defensive guard: a vigil tap commits `story.endingId`, and on
    // reload the ending branch hides `#vigilChoice` (and this button
    // inside it), so `meet-orra` is NOT reachable by tap after a vigil.
    // Post-reload recognition comes from boot hydration of Orra's
    // memory, which the served-recognition spec reads off window.__game.
    // If this action is ever dispatched while Orra already holds a vigil
    // fact, re-select the recalled return line (same selector the boot
    // hydration uses) instead of wiping it back to first contact. A
    // fresh slot (no fact) gets first contact.
    const orraLine = selectOrraRecognitionLine(state.npcs.orra.memory);
    const orraLineId = orraLine?.lineId || ORRA_FIRST_CONTACT_LINE_ID;
    state.npcs.orra.lastLineId = orraLineId;
    state.npcs.orra.lastLine = lineCopyForOrraLineId(orraLineId);
    state.npcs.orra.lastLineMemoryRefs = orraLineId === ORRA_FIRST_CONTACT_LINE_ID
      ? []
      : [orraLineId];
    // Meeting Orra is talk-only, but leaving the same three choices untouched
    // makes the job continuation unclear. Retire this one-shot control and
    // name the still-available primary action without changing the beat.
    const meetOrraButton = document.getElementById("meetOrraButton");
    if (meetOrraButton) {
      meetOrraButton.disabled = true;
      meetOrraButton.textContent = "Saint Orra heard you. Next: View next jobs.";
    }
    markStateDirty();
    publishState();
    return;
  }

  if (choiceId === "choose-return-tone") {
    // The return-tone action is only legal after the recognition beat
    // has been settled for at least RECOGNITION_SETTLE_MS. A single
    // DOM gesture can deliver `pointerdown` before, and `pointerup` /
    // `click` after, the `setBeat("io-return-recognition")` transition
    // — without this settle gate the click that meant "Return to Io"
    // is reinterpreted as the newly-rendered return-tone control on
    // the same finger stroke.
    //
    // Producer: the delivery-recognition setTimeout in `deliverPacket`
    // stamps `state.interaction.recognitionEnteredAt = performance.now()`
    // on the SAME callback that calls `setBeat("io-return-recognition")`,
    // so the stamp lands atomically with the beat transition. On a
    // reload the timer is intentionally NOT cancelled (see the note in
    // `reloadFromSave`) so `memoryBeat` publishes on schedule; the
    // stamp therefore lands with the beat transition after reload too,
    // and the same-gesture race window is guarded identically. When a
    // beat is entered by another path (e.g. `return-to-io` directly
    // advancing off a durable save) `recognitionEnteredAt` may remain
    // unset — `typeof === "number"` treats that as "settled" (gate
    // passes), the correct polarity: an already-settled restored beat
    // cannot itself be part of a same-gesture race.
    //
    // Why time and not frame count: `state._runtime` has no frame
    // producer (the rAF `tick()` does not maintain a counter — only
    // `_runtime.audio.*` fields exist), so a frame-index gate would
    // be dead code. `performance.now()` is monotonic and already used
    // for beat timing elsewhere in this file.
    //
    // #2174: the input adapter no longer writes `state.player.returnReason`
    // on click — ALL THREE return-surface buttons (acknowledge / skip /
    // deliver) stage into `state.interaction.pendingReturnReason`, and the
    // reason is committed HERE, only after BOTH the `beat` guard AND the
    // `RECOGNITION_SETTLE_MS` settle gate below pass. For the settle gate
    // to actually reject the same-gesture "Return to Io" → "Blunt return"
    // reinterpretation, `state.interaction.recognitionEnteredAt` must be
    // stamped on every path into `io-return-recognition` — the
    // `return-to-io` choice stamps it inside the input-adapter click
    // handler (see `stampRecognitionEntryIfReturnToIo` in inputAdapters.js);
    // the `deliverPacket()` setTimeout path stamps it at its own setBeat
    // site. The pending reason is CLEARED unconditionally on entry here,
    // so a stale stage from a rejected gesture never persists past the
    // next `choose-return-tone` dispatch.
    const pendingReason = state.interaction.pendingReturnReason ?? null;
    state.interaction.pendingReturnReason = null;
    const pendingDownAt = state.interaction.pendingReturnDownAt ?? null;
    state.interaction.pendingReturnDownAt = null;
    if (state.scene.beat !== "io-return-recognition") {
      return;
    }
    const enteredAt = state.interaction.recognitionEnteredAt;
    if (
      typeof enteredAt === "number"
      && performance.now() - enteredAt < RECOGNITION_SETTLE_MS
    ) {
      return;
    }
    // #2181: a gesture that STARTED before the recognition beat began was
    // aimed at whatever the button said then ("Return to Io"), not at the
    // tone the ~1180ms auto-advance re-labelled it to. Refuse it; the
    // player's next deliberate tap on a tone commits normally.
    if (
      typeof pendingDownAt === "number"
      && typeof enteredAt === "number"
      && pendingDownAt < enteredAt
    ) {
      return;
    }
    if (
      typeof pendingReason === "string"
      && IO_RETURN_TONE_OPTIONS.some((o) => o.id === pendingReason)
    ) {
      state.player.returnReason = pendingReason;
      markStateDirty();
    }
    // This was the fresh run's first deliberate return tone. Subsequent
    // recognition beats in this run may use only facts minted after reset.
    state.story.freshStartRecognition = false;
    setBeat("return-tone-choice");
    // #1234: the tone the player just struck is marked "for later
    // episode use" in the script — persist it durably NOW, not at the
    // next incidental save. Without this, the last write was
    // deliverPacket()'s persist() at packet-delivered, so a reload
    // after choosing silently lost both the fork beat and
    // player.returnReason. forceSave writes local + authoritative
    // copies (same posture as the Orra mint branch above).
    await forceSave();
    publishState();
    return;
  }

  if (choiceId === "ask-for-next-job") {
    // M-CONTINUE-E1: advance from `return-tone-choice` into the
    // next-job beat authored in `packages/aftersign/next-job-beat.js`.
    // The trigger literal on the beat module (`after-return-tone-choice`)
    // is the contract this branch honors — same posture, same gate.
    if (state.scene.beat !== "return-tone-choice") {
      return;
    }
    // Io's handoff is a promise attached to the packet already on the
    // counter. Arm its identity now, not only after the optional
    // “Take the second packet” acknowledgement: a player can touch the
    // visible packet as soon as the red-tag job is spoken. Other
    // readers depend on this arming: `deliver-packet` at io-next-job
    // picks `delivery.id` from it, and the round-two board keeps the
    // "Red tag — Saint Orra" label from it. Do NOT disarm it here.
    //
    // #2577: this arming is NOT an acceptance. The Episode 1 ending
    // reads only `state.player.redTagAccepted`, which is set solely by
    // the visible "Take the second packet" (`accept-second-packet`) tap.
    state.player.secondPacketHandoffAccepted = true;
    state.delivery = { id: "red-tag", outcome: "unknown" };
    if (packetButton) {
      packetButton.textContent = "Keep the seal";
      packetButton.dataset.packetJob = "red-tag";
    }
    setBeat("io-next-job");
    await forceSave();
    publishState();
    return;
  }

  if (choiceId === "accept-second-packet" || choiceId === "ask-what-changed") {
    if (state.scene.beat !== "io-next-job") {
      return;
    }
    // #2732: `== null` so a player shape missing the field (undefined)
    // still records the first tap instead of silently skipping it.
    if (state.player.redTagFirstTap == null) {
      state.player.redTagFirstTap = choiceId === "accept-second-packet"
        ? "take-second-packet"
        : "ask-what-changed";
    }
    const secondPacketCopy = servedIoDialogue.secondPacketAcknowledgement({
      returnReason: state.player.returnReason,
      playerName: state.player.name,
    });
    const selectedChoice = secondPacketCopy.choices.find((choice) => choice.id === choiceId);
    if (selectedChoice) {
      if (choiceId === "accept-second-packet") {
        // The acceptance path leaves the player on io-next-job, where the
        // visible packet can be tapped before the alternate Deliver control.
        // Reset the job-local outcomes here too: otherwise that direct path
        // carries the blue packet's seal and route selection into the red tag.
        ioSecondPacketResponseLine = null;
        state.packet = {
          delivered: false,
          route: null,
          sealed: true,
          deliveredAt: null,
        };
        state.player.secondAction = null;
        clearVisibleRouteSelections();
        state.player.secondPacketHandoffAccepted = true;
        // #2577: the explicit acceptance fact — the only input the
        // Episode 1 ending resolver accepts for "you accepted the red tag".
        state.player.redTagAccepted = true;
        state.delivery = { id: "red-tag", outcome: "unknown" };
        if (packetButton) {
          packetButton.textContent = "Keep the seal";
          packetButton.dataset.packetJob = "red-tag";
        }
      }
      ioSecondPacketPointerChoiceId = selectedChoice.id;
      ioSecondPacketResponseLine = selectedChoice.response;
      state.npcs.io.lastLine = selectedChoice.response;
      state.npcs.io.lastLineMemoryRefs = [];
      markStateDirty();
      // #3454: accepting the visible red-tag choice mints the only ending
      // acceptance fact. Persist it before the player can reload or take a
      // later action; the alternate question remains presentation-only.
      if (choiceId === "accept-second-packet") {
        await forceSave();
      }
      renderText();
      publishState();
    }
    return;
  }

  if (
    choiceId === "carry-name-to-bell-archive"
    || choiceId === "leave-name-with-orra"
  ) {
    const offeredAction = orraPaybackActionForDelivery(state.delivery);
    const continuingEpisodeOneEnding = choiceId === "carry-name-to-bell-archive"
      && state.story.endingId?.startsWith("ending-")
      && document.getElementById("saintOrraNameCase");
    if (
      !continuingEpisodeOneEnding
      && (
        state.scene.beat !== "io-return-recognition"
        || choiceId !== offeredAction
        // #2804 F1: no red tag taken, or Orra's need line not shown → no carry.
        || state.player.redTagAccepted !== true
        || !document.getElementById("saintOrraReturnNeed")
      )
    ) {
      return;
    }
    // M3-E1 (#2260) — Soren PR #2264 review AI006: the earlier draft
    // called `setBeat(orraPaybackEndingBeat(choiceId))` where the
    // ending-beat id (`ending-bell-archive` / `ending-orra-keeps-name`)
    // is NOT in the engine's `AftersignStoryBeatId` union and no
    // renderer owns it — the tap landed on a beat nothing drew.
    // The engine's ending-beat renderer is #2259's slice; today the
    // commit is proven by the DURABLE record on
    // `state.player.orraPaybackAction` (survives reload via
    // deliverySnapshotState / applyRestoredState) plus the committed
    // data stamp on the payback button below. The beat deliberately
    // stays on `io-return-recognition` so the DOM remains in a beat
    // the renderer owns.
    const pendingButton = document.getElementById("orraPaybackAction");
    if (pendingButton) {
      pendingButton.disabled = true;
      pendingButton.setAttribute("data-pending", "true");
      pendingButton.setAttribute("aria-busy", "true");
      pendingButton.textContent = "Carrying name…";
    }
    state.player.orraPaybackAction = choiceId;
    // Mark the committed outcome on the button itself so the played
    // proof (`aftersign/e2e/orra-payback.playtest.spec.ts`) can
    // observe the tap landing without depending on a yet-unrendered
    // ending beat. The forward-hook ending-beat id is also surfaced
    // for #2259's downstream consumer; keeping the symbol imported
    // and read from here prevents a dead-import regression as the
    // consumer lands.
    const endingBeatId = orraPaybackEndingBeat(choiceId);
    const committedButton = document.getElementById("orraPaybackAction");
    if (committedButton) {
      committedButton.setAttribute("data-orra-payback-committed", choiceId);
      committedButton.setAttribute("data-orra-payback-ending", endingBeatId);
      committedButton.disabled = true;
    }
    markStateDirty();
    await forceSave();
    if (choiceId === "carry-name-to-bell-archive") {
      renderMaudBellArchive(document, {
        storedName: state.player.name,
        endingId: state.story.maudBellArchiveEndingId,
        endingName: state.story.maudBellArchiveName,
        onOpenDoor: () => { void choose("open-unlit-door"); },
        onChooseDoor: (choiceId) => { void choose(choiceId); },
        doorChoice: state.story.doorChoice,
        onSelect: (_selected, ending) => {
          state.story.maudBellArchiveEndingId = ending.id;
          // #2754: persist the chosen name so a restored card shows it.
          state.story.maudBellArchiveName = ending.name ?? null;
          markStateDirty();
          // renderBellArchiveScene awaits this promise before rendering the
          // terminal card, so the ending id is durable before the card shows.
          // publishState runs whether or not persistence succeeds.
          return persistAuthoritative({ dirty: true })
            .catch((err) => {
              // eslint-disable-next-line no-console
              console.warn(err);
            })
            .finally(() => publishState());
        },
      });
      // The name-card heading is the player's next decision context. Put it
      // at the top of the visible phone surface rather than only revealing
      // the final choice row at the bottom.
      scrollDialogueToNewestSection(document.getElementById("episodeOneEnding"), { alignStart: true });
    }
    if (choiceId === "leave-name-with-orra") {
      const resolvedEnding = resolveEpisodeOneEnding({
        packetSealed: firstPacketSealedForIoFinal() ?? state.packet.sealed,
        redTagCarried: state.player.redTagAccepted === true,
        vigilAction: latestOrraRecognitionMemory(state.npcs.orra.memory)?.action,
      });
      document.getElementById("saintOrraReturnNeed")?.remove();
      renderEpisodeOneEnding(document, resolvedEnding, {
        onReplayEpisodeOne: () => resetSliceSave({ keepMusic: true }),
        terminal: {
          title: "End of Episode 1",
          line: "The Bell Archive path is closed on this run. Replay Episode 1 to carry the name there.",
        },
      });
      scrollDialogueToNewestSection(document.getElementById("episodeOneEnding"));
    }
    // The Orra choice remains terminal on this beat. Bell Archive instead
    // replaces the surface with Maud's name selection; the chosen Act II
    // ending is saved to story.maudBellArchiveEndingId (#2651).
    publishState();
    return;
  }

  if (choiceId === "carry-red-tag-to-saint-orra") {
    if (!state.story.endingId || state.player.redTagDeliveredToSaintOrra) return;
    // A durable save can take a network round-trip. Commit the visible control
    // first so a tap has immediate feedback and cannot submit twice.
    const carryControl = document.querySelector(
      'button[data-choice-id="carry-red-tag-to-saint-orra"]',
    );
    if (carryControl instanceof HTMLButtonElement) {
      carryControl.disabled = true;
      carryControl.setAttribute("aria-busy", "true");
      carryControl.setAttribute("data-pending", "true");
    }
    state.player.redTagDeliveredToSaintOrra = true;
    markStateDirty();
    try {
      await forceSave();
    } catch (error) {
      if (carryControl instanceof HTMLButtonElement) {
        carryControl.disabled = false;
        carryControl.removeAttribute("aria-busy");
        carryControl.removeAttribute("data-pending");
      }
      throw error;
    }
    renderSaintOrraEndingRecall();
    publishState();
    return;
  }

  if (choiceId === "open-unlit-door") {
    if (!state.story.maudBellArchiveEndingId || state.story.maudBellArchiveDoorOpen) return;
    const doorControl = document.querySelector('button[data-choice-id="open-unlit-door"]');
    if (doorControl instanceof HTMLButtonElement) {
      doorControl.disabled = true;
      doorControl.setAttribute("aria-busy", "true");
      doorControl.setAttribute("data-pending", "true");
    }
    state.story.maudBellArchiveDoorOpen = true;
    markStateDirty();
    let persisted = false;
    try {
      persisted = await persistAuthoritative({ dirty: true });
    } catch (error) {
      // The persistence runtime normally reports failure with false, but a
      // transport rejection must follow the same rollback path.
      console.warn(error);
    }
    if (!persisted) {
      state.story.maudBellArchiveDoorOpen = false;
      markStateDirty();
      renderMaudBellArchive(document, {
        storedName: state.player.name,
        endingId: state.story.maudBellArchiveEndingId,
        endingName: state.story.maudBellArchiveName,
        doorOpen: false,
        doorChoice: state.story.doorChoice,
        ioFinalDialogue: resolveIoFinalDialogue({
          packetSealed: firstPacketSealedForIoFinal(),
          doorChoice: state.story.doorChoice,
          bellArchiveName: state.story.maudBellArchiveName,
          bellArchiveEndingId: state.story.maudBellArchiveEndingId,
        }),
        onOpenDoor: () => { void choose("open-unlit-door"); },
        onChooseDoor: (nextChoiceId) => { void choose(nextChoiceId); },
        onBeginEpisodeTwo: beginEpisodeTwo,
      });
      return;
    }
    publishState();
    // The door choices were pinned once, synchronously, before this save
    // resolved; the re-render after it can grow the card and push them below
    // the phone fold on a slow device. Re-pin with the settling scroll so
    // every door choice is in view before the player is asked to pick one.
    scrollDialogueToNewestSection(document.querySelector(".maud-bell-archive__door-choices"));
    return;
  }

  if (["keep-official-record", "protect-private-lie", "hang-new-sign"].includes(choiceId)) {
    if (!state.story.maudBellArchiveDoorOpen || state.story.doorChoice) return;
    state.story.doorChoice = choiceId;
    markStateDirty();
    await forceSave();
    renderMaudBellArchive(document, {
      storedName: state.player.name,
      endingId: state.story.maudBellArchiveEndingId,
      endingName: state.story.maudBellArchiveName,
      doorOpen: true,
      doorChoice: state.story.doorChoice,
      ioFinalDialogue: resolveIoFinalDialogue({
        packetSealed: firstPacketSealedForIoFinal(),
        doorChoice: state.story.doorChoice,
        bellArchiveName: state.story.maudBellArchiveName,
        bellArchiveEndingId: state.story.maudBellArchiveEndingId,
      }),
      onOpenDoor: () => { void choose("open-unlit-door"); },
      onChooseDoor: (nextChoiceId) => { void choose(nextChoiceId); },
      onBeginEpisodeTwo: beginEpisodeTwo,
    });
    // #2935: the committed card ("End of Episode 1" + Begin Episode 2)
    // replaces the door card inside the bounded `.hud .panel` scroller. The
    // card's own scrollIntoView only reaches its inner scrollport, so pin the
    // outer panel to the new card's bottom edge here, as the name-choice path
    // already does. Without this the card stays below the fold until a swipe.
    scrollDialogueToNewestSection(document.getElementById("episodeOneEnding"));
    publishState();
    return;
  }

  if (choiceId === "return-to-orra") {
    orraHasDialogueFloor = true;
    const selected = selectOrraRecognitionLine(state.npcs.orra.memory);
    state.npcs.orra.lastLineId = selected.lineId;
    state.npcs.orra.lastLine = lineCopyForOrraLineId(selected.lineId);
    state.npcs.orra.lastLineMemoryRefs = selected.lineId === ORRA_FIRST_CONTACT_LINE_ID
      ? []
      : [selected.lineId];
    markStateDirty();
    publishState();
    return;
  }

  throw new Error(`Unknown AFTERSIGN choice: ${choiceId}`);
};

const advance = async () => {
  // An untouched first packet has no delivery-outcome memory, but the visible
  // Return to Io control must still reach the no-choice recognition beat.
  if (state.packet.delivered) {
    markStateDirty();
    // #1113: the RETURN recognition beat carries the full feel envelope
    // (glow/DOM feedback/impact burst) — a returning session must FEEL
    // the recognition, not just read the line. deliverPacket() stamps
    // this clock for the live delivery beat; the reload→return path
    // reached the beat with the clock still null, so every envelope
    // consumer (recognitionEnvelopeAt, syncRecognitionDomFeedback,
    // impact-burst particles) computed as inactive and the e2e waits
    // stalled. Same lifecycle as deliverPacket: stamp, reset burst
    // bookkeeping, null the clock when the beat's window closes.
    // #1128: arm the recognition clock in the tick loop (not here),
    // so cold-CI rAF starvation cannot skip the burst window. See the
    // pendingRecognitionArm declaration for the full rationale.
    pendingRecognitionArm = true;
    state.interaction.recognitionBeatReport = null;
    lastImpactBurstChirpAt = null;
    impactBurstParticles = [];
    setTimeout(() => {
      publishRecognitionBeatReport(MEMORY_RECOGNITION_FEEDBACK.durationMs);
      memoryRecognitionBeatStartedAt = null;
      pendingRecognitionArm = false;
      lastImpactBurstChirpAt = null;
      impactBurstParticles = [];
      markStateDirty();
    }, MEMORY_RECOGNITION_FEEDBACK.durationMs);
    // #1949: stamp the settle-gate clock on the reload→return path too,
    // exactly as deliverPacket()'s timeout does. Without this stamp a
    // restored/stale `recognitionEnteredAt` (a performance.now() value
    // from a previous page's time origin) — or none at all — decides
    // the `choose-return-tone` gate instead of this beat's real entry.
    // Overwriting it here, synchronously before setBeat, guarantees the
    // gate always measures from THIS transition.
    if (!state.interaction || typeof state.interaction !== "object") {
      state.interaction = {};
    }
    state.interaction.recognitionEnteredAt = performance.now();
    setBeat("io-return-recognition");
    // #2336 follow-up: persist the recognition beat on the reload→return
    // path too. Without this save the authoritative record keeps the
    // pre-transition `packet-delivered` beat, and a later page.reload()
    // restores it and paints the returning-session line over it.
    // Fire-and-forget, matching deliverPacket's save; a failed write must
    // not break the in-memory transition.
    void forceSave().catch(() => null);
  }
};

const waitForStoryIdle = async () => {
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  publishState();
};

const setSaveFailureNotice = (failed, { authoritative = false } = {}) => {
  if (!line?.parentNode) return;
  const noticeId = authoritative ? "saveFailureNotice" : "localSaveFailureNotice";
  let notice = document.getElementById(noticeId);
  if (!failed) {
    notice?.remove();
    return;
  }
  if (!notice) {
    notice = document.createElement("p");
    notice.id = noticeId;
    notice.setAttribute("role", "status");
    notice.setAttribute("aria-live", "polite");
    notice.style.pointerEvents = "none";
    line.insertAdjacentElement("afterend", notice);
  }
  setTextContentIfChanged(
    notice,
    authoritative
      ? "Save failed. Your progress will retry on the next save."
      : "Save failed locally. Your progress will retry on the next save.",
  );
};

const setLoadFailureNotice = (failed) => {
  if (!line?.parentNode) return;
  const noticeId = "loadFailureNotice";
  let notice = document.getElementById(noticeId);
  if (!failed) {
    notice?.remove();
    return;
  }
  if (!notice) {
    notice = document.createElement("div");
    notice.id = noticeId;
    notice.setAttribute("role", "alert");
    notice.setAttribute("aria-live", "assertive");
    const message = document.createElement("p");
    message.textContent = "Unable to load saved progress. The displayed session may be incomplete.";
    const retry = document.createElement("button");
    retry.type = "button";
    retry.id = "retryLoadSave";
    retry.textContent = "Retry loading save";
    retry.addEventListener("click", () => {
      void reloadFromSave();
    });
    notice.append(message, retry);
    line.insertAdjacentElement("afterend", notice);
  }
};

const forceSave = async () => {
  if (breakMode === "local-only-save") {
    // #2715: `persist()` owns the local storage write AND reports a
    // caught storage error via a `false` return. On failure, preserve
    // dirty state + surface a non-blocking notice so the player knows
    // the next save will retry; on success, clear any stale notice.
    const persisted = persist({ dirty: false });
    if (!persisted) {
      state.save.dirty = true;
      setSaveFailureNotice(true);
      markStateDirty();
      renderText();
      publishState();
      return false;
    }
    setSaveFailureNotice(false);
    state.save.authority = "local-fallback";
    state.save.lastLoadProof = {
      source: "local-fallback",
      revision: state.save.revision,
      playerId: state.player.id,
    };
    markStateDirty();
    renderText();
    publishState();
    return true;
  }

  const persisted = await persistAuthoritative({ dirty: false });
  if (!persisted) {
    state.save.dirty = true;
    setSaveFailureNotice(true, { authoritative: true });
    markStateDirty();
    renderText();
    publishState();
    return false;
  }
  setSaveFailureNotice(false);
  state.save.lastLoadProof = {
    source: "server",
    revision: state.save.revision,
    playerId: state.player.id,
  };
  markStateDirty();
  renderText();
  publishState();
  return true;
};

const reloadFromSave = async ({ clearLocalState = false } = {}) => {
  // NOTE: intentionally do NOT cancel `deliveryRecognitionTimeout` here.
  // Its callback is the sole publisher of `state.story.memoryBeat` (and
  // the transition into `io-return-recognition`), and M2-E1 in
  // `flagship-surface-contract.spec.ts` depends on that publish surviving
  // an in-page reload. The #1918 tap-race is covered by the
  // `RECOGNITION_SETTLE_MS` gate in the `choose-return-tone` branch of
  // `choose()` above — `recognitionEnteredAt` is stamped in the same
  // synchronous callback body that sets the beat, so a `pointerup` on
  // a re-rendered return-tone control within one gesture is rejected
  // by the settle window without needing to cancel the timer here.
  const playerId = state.player.id;

  if (clearLocalState) {
    window.localStorage.removeItem(storageKey);
  }

  let authoritativeSave = null;
  if (breakMode !== "local-only-save") {
    try {
      authoritativeSave = await readAuthoritativeSave({ slot, playerId });
    } catch {
      setLoadFailureNotice(true);
      renderText();
      publishState();
      return;
    }
  }
  setLoadFailureNotice(false);
  const saved = authoritativeSave;

  if (saved || clearLocalState || breakMode === "local-only-save") {
    ioSecondPacketResponseLine = null;
    ioSecondPacketPointerChoiceId = null;
  }

  if (!saved) {
    // Two shapes reach this branch:
    //   (a) cold-boot no-op: caller invoked forceReload() with no
    //       args and there is nothing saved anywhere. The in-memory
    //       state is already at boot defaults — do nothing, so we
    //       stay byte-identical to the pre-#653 behavior and the
    //       many specs that call forceReload() before any save
    //       (io-phone-ready, io-recognition-*, memory-reference-
    //       integrity, npc-memory-line-contract...) keep passing.
    //   (b) explicit durability-wipe / local-only-save red probe:
    //       caller passed { clearLocalState: true } OR the runtime
    //       is in local-only-save break mode. HERE the caller is
    //       asserting "the durable path should have recovered
    //       something and did not" — we hard-reset the story/save
    //       surface so the failing assertions in the harness are
    //       genuine failures against a zeroed state, not stale
    //       in-memory state left over from before the wipe.
    if (!clearLocalState && breakMode !== "local-only-save") {
      return;
    }
    state.story.currentNpcId = null;
    state.story.memoryBeat = null;
    state.scene.beat = "packet-offered";
    // #736: clear the second-action flag too — otherwise a hard
  // reset could inherit the prior slice's kiosk acknowledgement
  // and mint a route-attention fact the new player never chose.
  state.player.secondAction = null;
  // Match resetSliceSave() shape (line ~1205) so the hard-reset
    // branch is consistent: `sealed: true` is the boot default and
    // `delivery.outcome: "unknown"` is what an unstarted slice
    // reports. The prior draft preserved packet.sealed via spread
    // while resetting delivery.outcome — Ivy flagged that as an
    // inconsistency on #675.
    state.packet = {
      delivered: false,
      route: null,
      sealed: true,
      deliveredAt: null,
    };
    state.delivery = { id: "blue-packet", outcome: "unknown" };
    // Deliberately DO NOT pre-clear `state.npcs.io.memory` here.
    // The saved-branch below (~2750) authoritatively re-hydrates it
    // from `saved.memory` / `saved.npcs.io.memory`, and any code
    // reached between this point and that assignment
    // (`markStateDirty`, publishState mirrors, or a `renderText()`
    // that touches `offeredJobsMemoryFromIoMemory`) must see the
    // memory the seed carried — not `[]`. Soren pinned this at
    // aftersign/main.js:2715 on the third PR #1642 review: an
    // unconditional wipe here made two seeded slots hydrate
    // identical (empty) offered-action sets at render time.
    state.save = {
      ...emptySave(),
      authority: authoritativeSave ? "server" : "local-fallback",
      lastLoadProof: {
        source: null,
        revision: null,
        playerId,
      },
    };
    // Hard reset: no delivered save survives, so no returning-session
    // override may survive either.
    armReturningSessionBootLine(false);
    markStateDirty();
    renderText();
    publishState();
    return;
  }

  state.player = {
    ...state.player,
    ...saved.player,
    flags: {
      ...state.player.flags,
      ...(saved.player?.flags ?? {}),
    },
  };
  // A restored mute silences interaction voices; publish it before any
  // gesture creates the (lazy) audio controller.
  state._runtime.audio.interactionMuted = state.player.musicMuted === true;
  state.packet = { ...state.packet, ...saved.packet };
  state.save.lastSeenBucket = coerceLastSeenBucket(saved.save?.lastSeenBucket);
  state.npcs.io.returnGreeting = selectIoReturnGreeting(state.save.lastSeenBucket);
  // #2267: restore `delivery.id` from the save instead of hardcoding
  // "blue-packet". Before this fix, a reload between `ask-for-next-job`
  // and the next deliver dropped the red-tag identity, so the packet
  // button fell back to the idle blue copy and the second-symptom
  // (post-red-tag-delivery reload) also reverted to round-1 copy.
  // Fallback chain: (1) the saved id when present (new saves write it
  // via `deliverySnapshotState`); (2) `secondPacketHandoffAccepted` as
  // a legacy-save bridge — any save that recorded the handoff accept
  // but predates the id write still restores to the red-tag identity;
  // (3) "blue-packet" default for cold / round-1 saves.
  const savedDeliveryId = typeof saved.delivery?.id === "string"
    ? saved.delivery.id
    : null;
  const restoredDeliveryId = savedDeliveryId
    ?? (state.player?.secondPacketHandoffAccepted ? "red-tag" : "blue-packet");
  const hasInteractedWithFirstPacket = state.story.firstPacketInteracted === true;
  state.delivery = {
    id: restoredDeliveryId,
    outcome: saved.delivery?.outcome || (state.packet.delivered && hasInteractedWithFirstPacket
      ? (state.packet.sealed ? "sealed" : "opened")
      : "unknown"),
  };
  // #3393 AC-4: restoring a red tag preserves the visible sealed action.
  if (restoredDeliveryId === "red-tag" && packetButton) {
    packetButton.textContent = "Keep the seal";
    packetButton.dataset.packetJob = "red-tag";
  }
  // #2446 — restore the third-NPC red-tag-delivery flag from the save
  // through the authored recorder, so a reload after a completed
  // red-tag delivery re-arms the `#aftersignRedTagRecipientLine`
  // render block with the acknowledgment line (not the default
  // greeting). `saved.redTagDeliveredToThirdNpc` is an optional field
  // written by `encodeAftersignDurableSave`.
  aftersignVerticalSlice = saved.redTagDeliveredToThirdNpc === true
    ? recordAftersignThirdNpcRedTagDelivery(createAftersignVerticalSliceState())
    : createAftersignVerticalSliceState();
  // Red-guard hook (#653): drop-memory deliberately loses Io's
  // persisted memory on reload so the harness can prove it would
  // catch a dropped-memory regression. No-op when breakMode is "".
  state.npcs.io.memory = breakMode === "drop-memory"
    ? []
    : (Array.isArray(saved.memory) && saved.memory.length > 0
        ? clone(saved.memory)
        : Array.isArray(saved.npcs?.io?.memory)
          ? clone(saved.npcs.io.memory)
          : []);
  // Red-guard hook (M-ORRA done-gate): deliberately drop Orra memory
  // on restore so the harness can prove recognition-loss goes red.
  state.npcs.orra.memory = breakMode === "orra-dropped"
    ? []
    : coerceOrraRecognitionMemory(saved.npcs?.orra?.memory);
  // publishState no longer re-derives Orra's spoken surface per
  // frame (see the comment above `syncIoLine` in publishState) —
  // stamp lastLineId/lastLine at every load site so the surface
  // is consistent by construction, not by frame-loop drift.
  const orraLineFromSaved = selectOrraRecognitionLine(state.npcs.orra.memory);
  state.npcs.orra.lastLineId = orraLineFromSaved.lineId;
  state.npcs.orra.lastLine = lineCopyForOrraLineId(orraLineFromSaved.lineId);
  state.npcs.orra.lastLineMemoryRefs = orraLineFromSaved.lineId === ORRA_FIRST_CONTACT_LINE_ID
    ? []
    : [orraLineFromSaved.lineId];
  state.save = { ...emptySave(), ...saved.save, dirty: false };
  state.save.authority = authoritativeSave ? "server" : "local-fallback";
  state.save.lastLoadProof = {
    source: authoritativeSave ? "server" : "local-fallback",
    revision: state.save.revision,
    playerId: state.player.id,
  };
  // A route-return screen is only valid after a delivery. A save made
  // while the player is still choosing a route can otherwise carry the
  // older `packet-delivered` beat while its packet remains undelivered;
  // restoring that contradictory pair projects the later "I ran early"
  // fork even though the player never chose it. The same guard runs at
  // the cold-boot path (`page.reload()` lands there, not here) so both
  // restore sites remap the one invalid persisted shape to
  // `packet-choice` — see `restoreFlagshipBeat` in
  // `./flagship-beat-migration.js`.
  state.scene.beat = restoreFlagshipBeat({
    savedBeat: saved.beat,
    packetDelivered: state.packet.delivered,
  });
  // #2747: the delivered-but-pre-recognition-save promotion to
  // `io-return-recognition` lives inside `restoreFlagshipBeat`, so this
  // path and the cold-boot path stay on one guard.

  // PR #1249 (Soren review) — READ the io-next-job durability stamp
  // written by `buildIoNextJobDurabilityStamp` at save time. This is
  // what makes `save.ioNextJob` load-bearing rather than a write-only
  // ornament: if the stamp says the player parked at `io-next-job`
  // for this same durable playerId, the restored beat snaps to
  // `io-next-job` (superseding the canonicalFlagshipBeat fallback
  // for legacy payloads whose `saved.beat` was migrated away from
  // the current id), and `returnReason` is re-hydrated from the
  // stamp when the restored `state.player.returnReason` is missing
  // (older payloads, or a partial write). Guarded by playerId
  // equality so a stamp from a different slot / migrated identity
  // can never leak into this restore.
  const ioNextJobStamp = saved.save && typeof saved.save === "object"
    ? saved.save.ioNextJob
    : null;
  if (
    ioNextJobStamp
    && ioNextJobStamp.parked === true
    && ioNextJobStamp.beat === "io-next-job"
    && ioNextJobStamp.playerId === state.player.id
  ) {
    state.scene.beat = "io-next-job";
    if (
      !state.player.returnReason
      && typeof ioNextJobStamp.returnReason === "string"
      && IO_RETURN_TONE_OPTIONS.some((o) => o.id === ioNextJobStamp.returnReason)
    ) {
      state.player.returnReason = ioNextJobStamp.returnReason;
    }
  }

  // In-page reload of a delivered save must recognize the returning
  // player exactly like a real page reload does — re-arm the #957
  // boot override from the restored memory + beat.
  armReturningSessionBootLine(Boolean(state.packet.delivered));

  // Reset recognition activity synchronously after restore, in the same
  // tick the reload returns (no RAF race for the flagship reset spec).
  // `state.interaction.recognitionFeedback` is deliberately LEFT ALONE: it
  // is amplitude CONFIG for the NEXT beat, not beat activity. Zeroing it
  // kills the returning-session camera feel (io-recognition-return-visual-
  // feel floor); re-arming it to the authored values breaks the measured-
  // vs-canned gate in io-recognition-memory-beat-contract, which zeroes it
  // and then forceReloads. Preserving it satisfies both.
  const recognitionReset = resetRecognitionAfterReload({
    clearDomFeedback: () => clearRecognitionDomFeedback({
      lineNode: line,
      speakerNode: speaker,
      stateReadoutNode: stateReadout,
    }),
    clearFeelCueVars: () => applyIoRecognitionFeelCueVars(null),
  });
  memoryRecognitionBeatStartedAt = recognitionReset.memoryRecognitionBeatStartedAt;
  pendingRecognitionArm = recognitionReset.pendingRecognitionArm;
  lastImpactBurstChirpAt = recognitionReset.lastImpactBurstChirpAt;
  impactBurstParticles = recognitionReset.impactBurstParticles;
  framesDuringRecognitionBeat = recognitionReset.framesDuringRecognitionBeat;
  recognitionDomFeedback = recognitionReset.recognitionDomFeedback;
  state.interaction.recognitionBeatReport = recognitionReset.recognitionBeatReport;
  state.interaction.recognitionSnippetFeelCue = recognitionReset.recognitionSnippetFeelCue;

  markStateDirty();
  renderText();
  publishState();
};

const enableAudio = () => getAudioController().enableAudio();
const playKioskConfirm = () => getAudioController().playKioskConfirm();
const playJobOfferConfirm = () => getAudioController().playJobOfferConfirm();
const triggerRecognitionImpactChirp = (cue) => getAudioController().triggerRecognitionImpactChirp(cue);

const setConfirmCameraKick = ({ worldX = CONFIRM_FEEDBACK.cameraKickWorldX, yawDegrees = CONFIRM_FEEDBACK.cameraKickDeg } = {}) => {
  state.interaction.confirmFeedback.cameraKickWorldX = worldX;
  state.interaction.confirmFeedback.cameraKickDeg = yawDegrees;
  markStateDirty();
  publishState();
};

// Harness-only: override the recognition-beat camera envelope
// amplitudes. Zeroing both proves the durable memoryBeat reports
// MEASURED camera motion (the probe reads the live pose, which goes
// flat when the envelope is flat), not canned contract literals.
const setRecognitionCameraEnvelope = ({
  cameraDeltaMeters = MEMORY_RECOGNITION_FEEDBACK.cameraDeltaMeters,
  cameraYawDegrees = MEMORY_RECOGNITION_FEEDBACK.cameraYawDegrees,
} = {}) => {
  state.interaction.recognitionFeedback.cameraDeltaMeters = cameraDeltaMeters;
  state.interaction.recognitionFeedback.cameraYawDegrees = cameraYawDegrees;
  markStateDirty();
  publishState();
};

const triggerKioskFeedback = (source) => {
  state.interaction.lastAction = source;
  state.interaction.kioskPulse = 1;
  state.interaction.confirmCount += 1;
  state.interaction.confirmStartedAt = performance.now();
  state.interaction.confirmFeedback = {
    ...state.interaction.confirmFeedback,
    active: true,
    remainingMs: CONFIRM_FEEDBACK.durationMs,
    reticleScalePeak: CONFIRM_FEEDBACK.reticleScalePeak,
    reticleLiftPx: CONFIRM_FEEDBACK.reticleLiftPx,
    audioCue: { ...CONFIRM_FEEDBACK.audioCue },
  };
  markStateDirty();
  publishState();
};

const playFailureStingAudio = () => getAudioController().playFailureStingAudio();

const triggerFailureFeedback = (source) => {
  state.interaction.lastAction = source;
  state.interaction.failureStartedAt = performance.now();
  state.interaction.failureFeedback = {
    ...FAILURE_FEEDBACK,
    active: true,
    remainingMs: FAILURE_FEEDBACK.durationMs,
    kind: typeof source === "string" && source.length > 0 ? source : null,
  };
  markStateDirty();
  publishState();
  void playFailureStingAudio();
};

let memoryBeatCameraProbe = null;
let memoryRecognitionBeatStartedAt = null;
// Frames the render loop actually painted during the current beat — the
// live-evidence count published in the beat report (#1127/#1134).
let framesDuringRecognitionBeat = 0;

// Analytic recognition-beat report (#1127/#1134/#1128): even with the
// arm-on-first-tick fix, a starved SwiftShader can paint too few frames
// for anything sampling LIVE transient values (specs, telemetry) to
// observe the beat's cues — some cue windows are 54ms wide. At beat END
// we sample the PURE envelope/motion math at 8ms steps over the beat's
// timeline and publish the peaks: what the beat was AUTHORED to feel
// like, independent of frames painted. framesDuringBeat says how much
// live evidence also exists; consumers gate live-DOM assertions on it.
const buildRecognitionBeatReport = (durationMs) => {
  const report = {
    beatDurationMs: durationMs,
    framesDuringBeat: framesDuringRecognitionBeat,
    peakSignGlowPx: 0,
    peakSealGlowPx: 0,
    peakRainRimAlpha: 0,
    peakHapticScale: 1,
    peakWarmth: 0,
    peakImpactBurstParticles: 0,
    peakCameraDeltaMeters: 0,
    peakCameraYawDegrees: 0,
  };
  const outcome = state.story.firstPacketInteracted === true
    ? (state.packet.sealed ? "sealed" : "opened")
    : "unknown";
  for (let t = 0; t <= durationMs; t += 8) {
    // recognitionEnvelopeAt is pure over ELAPSED time — sample it
    // directly rather than through recognitionMotionAt, which depends on
    // memoryRecognitionBeatStartedAt and returns the empty stub when the
    // clock never armed (the exact zero-frame case this report exists
    // to survive).
    const envelope = recognitionEnvelopeAt(t);
    const fb = computeRecognitionDomFeedback({
      elapsedMs: t,
      outcome,
      envelope,
    });
    if (fb.signGlowPx > report.peakSignGlowPx) report.peakSignGlowPx = fb.signGlowPx;
    if (fb.sealGlowPx > report.peakSealGlowPx) report.peakSealGlowPx = fb.sealGlowPx;
    if (fb.rainRimAlpha > report.peakRainRimAlpha) report.peakRainRimAlpha = fb.rainRimAlpha;
    if (fb.hapticScale > report.peakHapticScale) report.peakHapticScale = fb.hapticScale;
    if (fb.warmth > report.peakWarmth) report.peakWarmth = fb.warmth;
    const n = envelope?.impactBurst?.particles?.length ?? 0;
    if (n > report.peakImpactBurstParticles) report.peakImpactBurstParticles = n;
    // Camera envelope peaks (absolute magnitude — the envelope emits
    // signed motion, but the assertions in
    // io-recognition-return-visual-feel.spec.ts:361-364 test the peak
    // amplitude reached during the beat against a positive band
    // [0.24, 0.36] m and [3, 5] deg). Without this fold both fields
    // stay 0 and the new spec reds, because the loop above only
    // records DOM-cue peaks (glow/rim/haptic/warmth/particles).
    const cameraDelta = Math.abs(envelope?.cameraDeltaMeters ?? 0);
    if (cameraDelta > report.peakCameraDeltaMeters) {
      report.peakCameraDeltaMeters = cameraDelta;
    }
    const cameraYaw = Math.abs(envelope?.cameraYawDegrees ?? 0);
    if (cameraYaw > report.peakCameraYawDegrees) {
      report.peakCameraYawDegrees = cameraYaw;
    }
  }
  return report;
};

const publishRecognitionBeatReport = (durationMs) => {
  state.interaction.recognitionBeatReport = buildRecognitionBeatReport(durationMs);
  markStateDirty();
};
// #1128 fix: on cold SwiftShader CI, deliverPacket() and advance() run
// synchronously from an input.choose() await — the FIRST rAF after that
// can be starved by >200ms while the WebGL surface warms. Stamping
// memoryRecognitionBeatStartedAt with performance.now() at that moment
// makes recognitionMotionAt() see an already-elapsed burst window
// (particleBurstStartFrame=4 → 67ms) on the very first tick that fires,
// so impactBurstAt returns particles.length=0 and syncImpactBurstDom
// never reconciles any nodes. Fix: defer the arm to the tick loop —
// mark pendingRecognitionArm=true here, and on the next tick, stamp
// memoryRecognitionBeatStartedAt = rAF's `now` (which is the render
// clock, not the wall clock). The burst then measures its window from
// the first frame that ACTUALLY paints, immune to cold-start rAF
// starvation. The setTimeout(1180) that closes the beat stays on wall
// clock; a starved-cold beat therefore runs its animation window
// against tick time and only truncates the tail — which is fine, the
// tail lands after inputLockMs anyway.
let pendingRecognitionArm = false;
let lastImpactBurstChirpAt = null;
let impactBurstParticles = [];
let recognitionDomFeedback = {
  active: false,
  signGlowPx: 0,
  sealGlowPx: 0,
  rainRimAlpha: 0,
  hapticScale: 1,
  warmth: 0,
};

const easeOutCubic = (value) => 1 - ((1 - clamp(value, 0, 1)) ** 3);
const easeInOutCubic = (value) => {
  const k = clamp(value, 0, 1);
  return k < 0.5 ? 4 * k * k * k : 1 - ((-2 * k + 2) ** 3) / 2;
};

const recognitionEnvelopeAt = (elapsedMs) =>
  recognitionFeedbackEnvelopeAt(
    elapsedMs,
    state.packet.sealed ? "sealed" : "opened",
    state.interaction.recognitionFeedback,
  );

// Compute the recognition envelope's contribution at an arbitrary
// timestamp — 0 when no recognition beat is running. Shared by the
// render tick and the analytical camera probe so the probe measures
// the SAME pose the loop paints (the earlier draft omitted this from
// computeCameraPoseAt, so the durable beat under-reported the dolly
// by ~6x versus what the camera actually did).
const recognitionMotionAt = (nowMs) => {
  if (memoryRecognitionBeatStartedAt === null) {
    // Must include EVERY key the render loop reads from this shape —
    // signLight.intensity (line ~1515) sums recognitionMotion.signGlowBoost
    // every frame, and `undefined + number` = NaN, which three.js silently
    // propagates into the point-light shader and blacks out the scene.
    // The aftersign e2e lane went red on exactly this before we added
    // signGlowBoost to the inactive-branch stub.
    return {
      cameraDeltaMeters: 0,
      cameraYawDegrees: 0,
      signGlowBoost: 0,
      impactBurst: {
        particles: [],
        chirp: {
          shouldTrigger: false,
          frequencyHz: 880,
          durationMs: 90,
        },
      },
    };
  }
  return recognitionEnvelopeAt(
    nowMs - memoryRecognitionBeatStartedAt,
    state.packet.sealed ? "sealed" : "opened",
    state.interaction.recognitionFeedback,
  );
};

const syncRecognitionDomFeedback = (nowMs) => {
  if (memoryRecognitionBeatStartedAt === null) {
    // Off-beat inert baseline: every recognitionDomFeedback field must
    // be zero (or `hapticScale: 1`, the neutral scale). The guard used
    // to trigger only on `active === true`, but
    // applyRecognitionDomFeedback (recognition-dom-feedback.js:70)
    // writes `signGlowPx = 8 + kioskSign * 18 + lantern * 10` — the
    // BASE 8 leaks through on late-beat frames where every cue's
    // intensity has already dropped to 0 but `normalized` is 0 or 1 (so
    // `active === false`). When the beat clock nulled, the `active`-only
    // cleanup was skipped and the stale `signGlowPx: 8` survived across
    // `forceReload({ clearLocalState: true })` — the flake Mara caught
    // on PR #1139 review (`resetFeedback.signGlowPx === 8` at
    // flagship-surface-contract.spec.ts :750). Check the inert
    // invariant directly: if any field is off-baseline, run the same
    // clear the `active`-only branch used to.
    const inert =
      !recognitionDomFeedback.active
      && recognitionDomFeedback.signGlowPx === 0
      && recognitionDomFeedback.sealGlowPx === 0
      && recognitionDomFeedback.rainRimAlpha === 0
      && recognitionDomFeedback.hapticScale === 1
      && recognitionDomFeedback.warmth === 0;
    if (!inert) {
      clearRecognitionDomFeedback({
        lineNode: line,
        speakerNode: speaker,
        stateReadoutNode: stateReadout,
      });
      recognitionDomFeedback = {
        active: false,
        signGlowPx: 0,
        sealGlowPx: 0,
        rainRimAlpha: 0,
        hapticScale: 1,
        warmth: 0,
      };
      markStateDirty();
    }
    return recognitionDomFeedback;
  }

  const elapsedMs = nowMs - memoryRecognitionBeatStartedAt;
  recognitionDomFeedback = applyRecognitionDomFeedback({
    lineNode: line,
    speakerNode: speaker,
    stateReadoutNode: stateReadout,
    elapsedMs,
    outcome: state.story.firstPacketInteracted === true
      ? (state.packet.sealed ? "sealed" : "opened")
      : "unknown",
    envelope: recognitionEnvelopeAt(elapsedMs),
  });
  markStateDirty();
  return recognitionDomFeedback;
};

  // Analytical model of the camera pose the tick loop paints — same
// formula as the tick body below, extracted so we can sample the peak
// wobble at fixed millisecond intervals INSTEAD of relying on rAF
// firing during the 220ms confirm window. On cold CI (SwiftShader,
// slow first paint) the render loop can skip the confirm window
// entirely — a single tick at progress≈0 followed by one at
// progress≈0.9 misses every wobble peak, and the measured delta/yaw
// collapse to zero. Analytical sampling makes the probe deterministic
// while still reading LIVE state (cameraKickWorldX / cameraKickDeg /
// state.player.x/z) so an override like setConfirmCameraKick({0,0})
// still zeros the reported motion.
const { computeCameraPoseAt } = createCameraPoseSampler({
  state,
  CONFIRM_FEEDBACK,
  FAILURE_FEEDBACK,
  prefersReducedMotion,
  interactionConfirmEnvelopeAt,
  failureStingEnvelopeAt,
  recognitionMotionAt,
  computeKioskCameraTarget,
  DEFAULT_KIOSK_CAMERA_RIG,
  THREE,
});

const startMemoryBeatCameraProbe = (startedAt) => {
  // Anchor the probe to the DETERMINISTIC "resting" camera pose (the
  // pose the render loop would paint with confirmWobble=0 and
  // failureWobble=0), NOT to camera.position.clone(). If we captured
  // the live clone we'd race the render loop: on cold CI runs the
  // first tick after startProbe can be the one that installs
  // state.player.x/z into camera.position for the first time, so
  // delta from (0, 2.25, 7.6) picks up ~0.26m of baseline instead
  // of the ~0.05m confirm kick we're actually measuring. This
  // anchors on state so the delta is purely the wobble contribution.
  // Anchor uses the SAME resting-pose math as computeCameraPoseAt's
  // base — otherwise dx/dz would encode the (rig-baseline vs
  // player*0.12 legacy) offset instead of the pure wobble
  // contribution we're trying to measure.
  const anchorPose = computeKioskCameraTarget(
    {
      playerX: state.player.x,
      playerZ: state.player.z,
      facingRadians: state.player.facingRadians,
      velocityX: 0,
      velocityZ: 0,
    },
    DEFAULT_KIOSK_CAMERA_RIG,
  );
  memoryBeatCameraProbe = {
    startedAt,
    startX: anchorPose.x,
    startZ: anchorPose.z,
    maxDeltaMeters: 0,
    maxYawDegrees: 0,
  };
  // Analytical peak-catcher: sample at 10ms intervals across the
  // 220ms confirm window. The confirm-wobble peak lands near
  // progress≈0.083 (first sine crest under the (1-p)^3 falloff);
  // a 10ms cadence has ~22 samples across the window, so we always
  // land within ~5ms of that peak regardless of rAF jitter.
  if (memoryBeatCameraProbe.intervalId) {
    clearInterval(memoryBeatCameraProbe.intervalId);
  }
  memoryBeatCameraProbe.intervalId = setInterval(() => {
    sampleMemoryBeatCameraProbe();
  }, 10);
};

const sampleMemoryBeatCameraProbe = (nowMs = performance.now()) => {
  if (!memoryBeatCameraProbe) {
    return;
  }
  // Prefer the analytical model — it reads live state and is
  // independent of whether the render loop has actually ticked
  // in the confirm window. camera.position/rotation is still
  // sampled (via tick's sampleMemoryBeatCameraProbe call) as a
  // fallback, but the analytical path guarantees peak coverage.
  const pose = computeCameraPoseAt(nowMs);
  const dx = pose.x - memoryBeatCameraProbe.startX;
  const dz = pose.z - memoryBeatCameraProbe.startZ;
  const deltaMeters = Math.hypot(dx, dz);
  const yawDegrees = Math.abs(THREE.MathUtils.radToDeg(pose.rotationZ));
  memoryBeatCameraProbe.maxDeltaMeters = Math.max(memoryBeatCameraProbe.maxDeltaMeters, deltaMeters);
  memoryBeatCameraProbe.maxYawDegrees = Math.max(memoryBeatCameraProbe.maxYawDegrees, yawDegrees);
};

const finishMemoryBeatCameraProbe = () => {
  sampleMemoryBeatCameraProbe();
  // SwiftShader can skip the rAF/interval samples around the recognition
  // envelope's crest. Sweep that same live pose model across the beat once
  // it has actually armed, so the report measures its authored motion rather
  // than a scheduler-dependent subset of frames. The model reads the current
  // runtime amplitudes, therefore zeroed test overrides still measure flat.
  if (memoryRecognitionBeatStartedAt !== null) {
    for (let elapsedMs = 0; elapsedMs <= MEMORY_RECOGNITION_FEEDBACK.durationMs; elapsedMs += 8) {
      sampleMemoryBeatCameraProbe(memoryRecognitionBeatStartedAt + elapsedMs);
    }
  }
  if (memoryBeatCameraProbe?.intervalId) {
    clearInterval(memoryBeatCameraProbe.intervalId);
  }
  const measured = memoryBeatCameraProbe
    ? {
        cameraDeltaMeters: Number(memoryBeatCameraProbe.maxDeltaMeters.toFixed(3)),
        cameraYawDegrees: Number(memoryBeatCameraProbe.maxYawDegrees.toFixed(2)),
      }
    : { cameraDeltaMeters: 0, cameraYawDegrees: 0 };
  memoryBeatCameraProbe = null;
  return measured;
};

// Handle for the delivery-recognition setTimeout armed in `deliverPacket`.
// The callback publishes `state.story.memoryBeat` and advances the beat to
// `io-return-recognition`; both surfaces are contract-pinned (see
// `flagship-surface-contract.spec.ts` M2-E1), so the timer is NOT cancelled
// on reload — see the note in `reloadFromSave`. The reference is kept
// module-scoped so future work that needs to introspect the in-flight
// publish has a seam to hook onto without touching call sites.
let deliveryRecognitionTimeout = null;

// Minimum wall-clock ms the recognition beat must be settled before a
// `choose-return-tone` tap is accepted. Sized well under one 60Hz frame
// budget (16.6ms) so a human tap never notices the gate, but comfortably
// above the pointer/click event ordering skew a single gesture produces
// as `setBeat("io-return-recognition")` re-renders the button tree.
const RECOGNITION_SETTLE_MS = 120;

// PR #2882 F1: Io's final line reads the FIRST packet's seal. Never fall back
// to `state.packet.sealed` — the second `deliver-packet` from `io-next-job`
// resets it to sealed:true. Prefer the once-recorded story flag; for a save
// written before that flag existed, derive from Io's durable memory facts
// (the same `"sealed" | "opened"` objects offeredJobsMemoryFromIoMemory reads),
// where any opened delivery means the seal was broken. Unknown → null (no line).
function firstPacketSealedForIoFinal() {
  if (state.story.firstPacketInteracted !== true) return null;
  if (typeof state.story.firstPacketSealed === "boolean") return state.story.firstPacketSealed;
  const memory = Array.isArray(state.npcs?.io?.memory) ? state.npcs.io.memory : [];
  if (memory.some((fact) => fact?.object === "opened")) return false;
  if (memory.some((fact) => fact?.object === "sealed")) return true;
  return null;
}

const deliverPacket = (source = "hud-button") => {
  triggerKioskFeedback(source);
  state.packet.delivered = true;
  state.packet.route = "blue rainline";
  state.packet.deliveredAt = new Date().toISOString();
  state.delivery.outcome = state.story.firstPacketInteracted === true
    ? (state.packet.sealed ? "sealed" : "opened")
    : "unknown";
  // #2878: record the first packet's seal once; later packets never overwrite it.
  if (state.story.firstPacketInteracted === true && typeof state.story.firstPacketSealed !== "boolean") {
    state.story.firstPacketSealed = state.packet.sealed === true;
  }
  // #2446 — when the completing delivery is the red-tag one, flip the
  // third remembering NPC's `redTagDeliveredToThirdNpc` flag through
  // the authored recorder. The resulting slice is read by the
  // `#aftersignRedTagRecipientLine` render block at
  // `io-return-recognition`, and the flag is mirrored into the save
  // payload by `createPersistHelpers`' `getRedTagDeliveredToThirdNpc`
  // thunk (see `aftersign/src/runtime/persistence.js`), so a reload
  // after delivery re-arms the acknowledgment line.
  if (
    state.delivery &&
    state.delivery.id === "red-tag" &&
    state.player.redTagAccepted === true
  ) {
    aftersignVerticalSlice = recordAftersignThirdNpcRedTagDelivery(
      aftersignVerticalSlice,
    );
  }
  const { packetOutcomeFact, secondActionFact } = memoryFacts();
  // #2799: `state.player.secondAction` resets to null for each new packet,
  // so a later delivery without a route tap mints no route-attention fact.
  // Replacing memory wholesale then dropped the player's earlier explicit
  // "I listened", and the missing fact read as "ran early" → "You found
  // the box anyway". Carry the prior explicit fact forward when this
  // delivery has none; a fresh tap still overrides it.
  const priorMemory = Array.isArray(state.npcs.io.memory) ? state.npcs.io.memory : [];
  const priorRouteAttention = secondActionFromMemory(priorMemory) === SECOND_ACTION.DONE
    ? SECOND_ACTION.DONE
    : rememberedSkippedRoute(priorMemory)
      ? SECOND_ACTION.SKIPPED
      : null;
  const priorRouteAttentionFact = priorRouteAttention
    ? buildSecondActionMemoryFact({ secondAction: priorRouteAttention, sessionId })
    : null;
  // #3120: a trusted courier is earned by a STREAK of sealed deliveries
  // acknowledged at the kiosk — TRUSTED_COURIER_SEALED_STREAK of them, past
  // the two-delivery sealed+done history that stays on the completed set
  // (PR #2890 F1). Io's memory is replaced per delivery, so the streak is
  // carried in its own courier-history fact; an opened packet or a skipped
  // route resets it. Once minted, trusted-courier survives later replacement.
  const priorTrusted = priorMemory.some(
    (fact) => fact?.kind === "courier-history" && fact?.object === "trusted-courier",
  );
  const priorStreakFact = priorMemory.find(
    (fact) => fact?.kind === "courier-history" && fact?.object === "sealed-streak",
  );
  const priorWasSealedAcknowledged = priorMemory.some(
    (fact) => fact?.kind === "delivery-outcome" && fact?.object === "sealed",
  ) && priorRouteAttention === SECOND_ACTION.DONE;
  const priorStreak = Number.isFinite(priorStreakFact?.count)
    ? priorStreakFact.count
    : (priorWasSealedAcknowledged ? 1 : 0);
  // A red-tag delivery is a new job. Its route credit must come only from a
  // choice made on that job, not from the blue packet's remembered choice.
  const thisDeliveryRouteAttention = state.delivery.id === "red-tag"
    ? state.player.secondAction
    : state.player.secondAction ?? priorRouteAttention;
  const thisDeliverySealedAcknowledged = state.packet.sealed === true
    && thisDeliveryRouteAttention === SECOND_ACTION.DONE;
  const sealedStreak = thisDeliverySealedAcknowledged ? priorStreak + 1 : 0;
  const trustedCourier = priorTrusted || sealedStreak >= TRUSTED_COURIER_SEALED_STREAK;
  const courierHistoryFact = trustedCourier
    ? { kind: "courier-history", subject: "player", object: "trusted-courier", sessionId, source: "server" }
    : sealedStreak >= 2
      ? { kind: "courier-history", subject: "player", object: "sealed-streak", count: sealedStreak, sessionId, source: "server" }
      : null;
  // Each red-tag delivery owns its route fact. Do not reuse the blue packet's
  // route attention when the player has not made a red-tag route choice.
  const routeAttentionFact = secondActionFact ?? (
    state.delivery.id === "red-tag" ? null : priorRouteAttentionFact
  );
  state.npcs.io.memory = [
    packetOutcomeFact,
    routeAttentionFact,
    courierHistoryFact,
  ].filter(Boolean);
  state.save.revision += 1;
  state.save.dirty = true;
  const beatStartedAt = performance.now();
  startMemoryBeatCameraProbe(beatStartedAt);
  // #1128: defer recognition-clock arm to the tick loop — see the
  // pendingRecognitionArm declaration. Prevents cold-CI rAF starvation
  // from swallowing the impact-burst window (frames 4-20 @60fps).
  pendingRecognitionArm = true;
  state.interaction.recognitionBeatReport = null;
  lastImpactBurstChirpAt = null;
  playKioskConfirm();
  markStateDirty();
  // Delivery ends on the explicit Return to Io control. The recognition
  // report may finish asynchronously, but it must not replace that control.
  setBeat("packet-delivered");
  deliveryRecognitionTimeout = setTimeout(() => {
    deliveryRecognitionTimeout = null;
    // Publish recognition state without changing the player-visible beat.
    // `packet-delivered` remains until the player taps Return to Io.
    const beatEndedAt = performance.now();
    const durableOutcome = state.npcs.io.memory.find((fact) => fact.kind === "delivery-outcome")?.object === "opened" ? "opened" : "sealed";
    const secondAction = secondActionFromMemory(state.npcs.io.memory);
    const { packetOutcome: memory_ref, secondAction: secondAction_memory_ref } = memoryRefsFromMemory(state.npcs.io.memory);
    const cameraMotion = finishMemoryBeatCameraProbe();
    publishRecognitionBeatReport(MEMORY_RECOGNITION_FEEDBACK.durationMs);
    memoryRecognitionBeatStartedAt = null;
    pendingRecognitionArm = false;
    lastImpactBurstChirpAt = null;
    impactBurstParticles = [];
    state.story.memoryBeat = {
      kind: "io_packet_return",
      outcome: durableOutcome,
      secondAction,
      memory_ref,
      secondAction_memory_ref,
      save_revision: state.save.revision,
      startedAt: beatStartedAt,
      endedAt: beatEndedAt,
      cameraDeltaMeters: cameraMotion.cameraDeltaMeters,
      cameraYawDegrees: cameraMotion.cameraYawDegrees,
      inputLockMs: Math.min(MEMORY_RECOGNITION_FEEDBACK.durationMs, Math.max(0, Math.round(beatEndedAt - beatStartedAt))),
      lineId: durableOutcome === "sealed"
        ? "io_return_packet_sealed"
        : "io_return_packet_opened",
    };
    markStateDirty();
    publishState();
    void persistAuthoritative({ dirty: true });
  }, 1180);
  void persistAuthoritative({ dirty: true });
};

const clearVisibleRouteSelections = () => {
  routeMemoryConfirmation = null;
  routeMemoryConfirmationDeliveryId = null;
  delete routeRiskChoice.dataset.routeMemoryConfirmation;
  delete routeRiskChoice.dataset.aftersignSelectedAction;
  stampRouteMemoryConfirmation();
  for (const button of [acknowledgeRouteButton, skipRouteButton, deliverButton]) {
    button.setAttribute("aria-pressed", "false");
    delete button.dataset.aftersignSelected;
    button.style.backgroundColor = "";
    button.style.borderColor = "";
  }
};

// `coldRecognition` is set only by the player's confirmed Start fresh tap
// (#3099). The harness reset (`__game.resetSliceSave`) is a setup step that
// places a returning player before the memory-citing dialogue, so it must not
// suppress recognition of facts minted after it.
const resetSliceSave = async ({ coldRecognition = false, keepMusic = false } = {}) => {
  resetConfirmationPending = false;
  resetButton.textContent = "Start fresh";
  resetButton.removeAttribute("data-reset-confirmation");
  const musicMutedBeforeReset = state.player.musicMuted === true;
  // Start fresh returns music to its cold-boot state: the audio runtime is
  // stopped and cleared (not just relabelled), so "Enable music" is true.
  // Replay Episode 1 (#3491) restarts the story, not the player's sound
  // choice, so it keeps music playing/muted exactly as the player left it.
  if (keepMusic) {
    // Leave the audio runtime and the sound button untouched.
  } else if (audioController) {
    audioController.resetMusic();
  } else {
    presentationOrchestrator.syncMusicButton({ started: false, muted: false });
    // The lazy audio controller publishes this once it exists; before the
    // first gesture, Start fresh still carries the player's mute.
    state._runtime.audio.interactionMuted = musicMutedBeforeReset;
  }
  window.localStorage.removeItem(storageKey);
  await clearAuthoritativeSave({ slot, playerId: state.player.id });
  packetIntent.reset();
  resetPacketGestureLog();
  state.scene.beat = "packet-offered";
  ioSecondPacketResponseLine = null;
  ioSecondPacketPointerChoiceId = null;
  state.story.currentNpcId = null;
  state.story.memoryBeat = null;
  // Start fresh must leave the terminal ending: without this, renderText's
  // endingId early return and lineForBeat's ending branch keep the page
  // dead on the ending card until a manual reload (Mara PR #2569 F1).
  state.story.endingId = null;
  state.story.maudBellArchiveEndingId = null;
  state.story.maudBellArchiveName = null;
  state.story.maudBellArchiveDoorOpen = false;
  // PR #2880 F1: the door choice is saved with the Act II ending, so Start
  // fresh must clear it too, or a replayed ending renders it already chosen.
  state.story.doorChoice = null;
  state.story.firstPacketSealed = null;
  state.story.firstPacketInteracted = false;
  // Keep the next return free of prior-run recognition after a player's
  // confirmed Start fresh. This marker is cleared when the player chooses
  // Io's return tone.
  state.story.freshStartRecognition = coldRecognition === true;
  // PR #2909 F1: Start fresh must leave the Night Post too — otherwise
  // lineForBeat keeps taking the continuation branch and persistence saves
  // episodeTwoNightPost:true again.
  state.story.episodeTwoNightPost = false;
  state.story.episodeTwoActOneEnded = false;
  state.story.nikoShortcutAnswer = null;
  // PR #3053 F1: the accepted Episode 2 job is durable too; without this a
  // replayed Night Post renders "Accepted" before Accept is tapped.
  state.story.episodeTwoAcceptedJobId = null;
  // #3055 — Start fresh must also drop the Unaddressed Child's answer, or
  // a replayed Act I ending card re-renders the named line before the
  // question is asked again.
  state.story.unaddressedChildAnswer = null;
  // PR #3412 F1: the "Enter the first door" flag is durable too; without this
  // a replayed Act II opening skips the Unaddressed Child's question and
  // renders "The First Door" first, and persistence re-saves it.
  state.story.episodeTwoActTwoContinued = false;
  state.story.episodeTwoFirstDoorStep = null;
  // #3046: Start fresh must also clear the visible route selections. The
  // receipt and reused-button affordances are module/DOM state rather than
  // durable state, so a fresh run cannot rely on a delivery id changing.
  clearVisibleRouteSelections();
  { 
    const endingHost = document.getElementById("episodeOneEnding");
    while (endingHost?.firstChild) endingHost.removeChild(endingHost.firstChild);
    endingHost?.removeAttribute("data-continuation");
  }
  state.player = {
    id: bootstrapPlayerId,
    // Reset must reproduce the SHAPE of the cold-boot `state.player`
    // — every field the served-page contract exposes, or downstream
    // reads land on `undefined` and throw. Missing `flags` was the
    // load-bearing gap: `publishState()` exposes `state.player` live,
    // and both `lineForBeat()` and the tap-driven memory-dialogue e2e
    // (reset-surface-orientation-contract.spec.ts) read
    // `state.player.flags.io_intro_seen` at the recognition beat.
    // Without it the reset would leave the returning slice unable to
    // reach the memory-citing branch (Soren PR #1262 REQUEST_CHANGES).
    //
    // `io_intro_seen: true` is intentional here — resetSliceSave is
    // the "start a fresh RETURNING session" entry point, not a
    // first-boot mint. The e2e uses it to place the player past
    // first-meeting so it can drive the memory-citing dialogue on
    // the shipped page; a cold `false` would branch into the
    // first-meeting copy and red the walk-through.
    name: null,
    flags: {
      io_intro_seen: true,
    },
    x: -1.8,
    z: 1.15,
    // Match the cold-boot kiosk-facing pose. Boot uses π so the
    // player faces the kiosk at -z; reset must not silently rotate
    // the slice away from the served-page contract.
    facingRadians: Math.PI,
    // #736: reset the second-action flag alongside the packet
    // outcome so a fresh slice cannot silently inherit a prior
    // player's kiosk acknowledgement.
    secondAction: null,
    returnReason: null,
    selectedJobOfferId: null,
    // #2732: keep the red-tag record fields in the reset shape so the
    // first-tap guard in choose() sees `null`, not `undefined`.
    redTagAccepted: false,
    redTagFirstTap: null,
    redTagDeliveredToSaintOrra: false,
    // M-LOOP route/risk is progression memory. Resetting the slice
    // must clear it with the rest of the player-input axes; otherwise
    // a fresh run can inherit the prior route posture.
    routeRisk: null,
    routeRiskDeliveryId: null,
    // #3344: the music mute is a player preference, not slice progress.
    // The audio controller keeps it across Start fresh, so the rebuilt
    // record must carry it too or the next save would persist unmuted.
    ...(musicMutedBeforeReset ? { musicMuted: true } : {}),
  };
  state.packet = { delivered: false, route: null, sealed: true, deliveredAt: null };
  state.delivery = { id: "blue-packet", outcome: "unknown" };
  // The packet button is an imperative visible projection, so restore its
  // blue-packet identity alongside the fresh state instead of letting the
  // previous red-tag DOM label survive the reset.
  if (packetButton) {
    packetButton.dataset.packetJob = "blue-packet";
    applyPacketButtonCopy(packetButton, "idle");
  }
  state.npcs.io.memory = [];
  state.npcs.io.lastLineMemoryRefs = [];
  state.npcs.orra.memory = [];
  state.npcs.orra.lastLineId = ORRA_FIRST_CONTACT_LINE_ID;
  state.npcs.orra.lastLine = lineCopyForOrraLineId(ORRA_FIRST_CONTACT_LINE_ID);
  state.npcs.orra.lastLineMemoryRefs = [];
  state.save = emptySave();
  movementOrchestrator.resetMovementState();
  state.interaction.lastAction = null;
  state.interaction.lastPointer = null;
  state.interaction.kioskPulse = 0;
  state.interaction.confirmCount = 0;
  state.interaction.confirmStartedAt = null;
  state.interaction.failureStartedAt = null;
  state.interaction.confirmFeedback = {
    ...CONFIRM_FEEDBACK,
    active: false,
    remainingMs: 0,
  };
  state.interaction.recognitionFeedback = {
    ...MEMORY_RECOGNITION_FEEDBACK,
  };
  impactBurstParticles = [];
  lastImpactBurstChirpAt = null;
  state.interaction.failureFeedback = {
    ...FAILURE_FEEDBACK,
    active: false,
    remainingMs: 0,
    kind: null,
  };
  memoryRecognitionBeatStartedAt = null;
  pendingRecognitionArm = false;
  recognitionDomFeedback = {
    active: false,
    signGlowPx: 0,
    sealGlowPx: 0,
    rainRimAlpha: 0,
    hapticScale: 1,
    warmth: 0,
  };
  clearRecognitionDomFeedback({
    lineNode: line,
    speakerNode: speaker,
    stateReadoutNode: stateReadout,
  });
  packetOrchestrator.setLastOutcomeForFailure(PACKET_OUTCOME.UNKNOWN);
  markStateDirty();
  syncPacketIntent();
  document.documentElement.style.setProperty("--confirm-shake-x", "0px");
  document.documentElement.style.setProperty("--confirm-shake-y", "0px");
  document.documentElement.style.setProperty("--confirm-reticle-scale", "1");
  document.documentElement.style.setProperty("--confirm-reticle-y", "0px");
  if (failureSting) {
    failureSting.style.opacity = "0";
  }
  camera.position.x = 0;
  camera.rotation.z = 0;
  renderText();
  // A confirmed replay replaces the ending card with the opening scene. Keep
  // that opening visible rather than retaining the ending card's scroll
  // offset, which can leave the safe-job control clipped above the viewport.
  window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  publishState();
};

// Harness-only: restore state from a snapshot produced by getSnapshot(),
// OR (no arg) fall back to resetSliceSave(). Restores the same fields
// getSnapshot() exposes — scene, player, packet, npcs, save — via a
// deep clone so the caller's snapshot is not aliased into live state.
// Runtime-only concerns (audio, transient interaction feedback) are
// intentionally left as-is; they aren't part of the story-state contract.
const reset = (snapshot) => {
  if (!snapshot || typeof snapshot !== "object") {
    resetSliceSave();
    return;
  }
  ioSecondPacketResponseLine = null;
  ioSecondPacketPointerChoiceId = null;
  const restored = clone(snapshot);
  if (restored.scene && typeof restored.scene.beat === "string") {
    state.scene.beat = restored.scene.beat;
  }
  if (restored.story && typeof restored.story === "object") {
    state.story.currentNpcId = restored.story.currentNpcId ?? null;
    state.story.memoryBeat = restored.story.memoryBeat ?? null;
  }
  if (restored.player && typeof restored.player === "object") {
    state.player = { ...state.player, ...restored.player };
  }
  if (restored.packet && typeof restored.packet === "object") {
    state.packet = { ...state.packet, ...restored.packet };
  }
  if (restored.delivery && typeof restored.delivery === "object") {
    // #2267: preserve the restored `delivery.id` (round-1 "blue-packet"
    // vs round-2 "red-tag"). The same hardcoded-id regression that bit
    // the full-reload restore above also lived here on the in-page
    // apply path, so an `applySnapshot` taken at `io-next-job` dropped
    // the red-tag identity. Falls back to `secondPacketHandoffAccepted`
    // for legacy snapshots that predate the id write.
    const restoredDeliveryIdInline = typeof restored.delivery.id === "string"
      ? restored.delivery.id
      : (state.player?.secondPacketHandoffAccepted ? "red-tag" : "blue-packet");
    state.delivery = {
      id: restoredDeliveryIdInline,
      outcome: restored.delivery.outcome || "unknown",
    };
    if (restoredDeliveryIdInline === "red-tag" && packetButton) {
      packetButton.textContent = "Keep the seal";
      packetButton.dataset.packetJob = "red-tag";
    }
  }
  if (restored.npcs && restored.npcs.io) {
    state.npcs.io.memory = Array.isArray(restored.npcs.io.memory)
      ? clone(restored.npcs.io.memory)
      : [];
    state.npcs.io.lastLine = restored.npcs.io.lastLine ?? null;
    state.npcs.io.lastLineMemoryRefs = Array.isArray(restored.npcs.io.lastLineMemoryRefs)
      ? clone(restored.npcs.io.lastLineMemoryRefs)
      : [];
  }
  if (restored.npcs && restored.npcs.orra) {
    state.npcs.orra.memory = coerceOrraRecognitionMemory(restored.npcs.orra.memory);
    // Fall back to deriving lastLine/lastLineId from the restored
    // memory if the persisted payload predates them (or the payload
    // was hand-shaped by a test) — the memory is the source of truth
    // for which line Orra should speak, per the pure-logic contract.
    // publishState no longer re-derives per frame (see its comment),
    // so a fallback that lands on first-contact when memory would
    // pick recognition would strand the surface out of sync.
    const orraLineFromRestored = selectOrraRecognitionLine(state.npcs.orra.memory);
    state.npcs.orra.lastLineId = typeof restored.npcs.orra.lastLineId === "string"
      ? restored.npcs.orra.lastLineId
      : orraLineFromRestored.lineId;
    state.npcs.orra.lastLine = typeof restored.npcs.orra.lastLine === "string"
      ? restored.npcs.orra.lastLine
      : lineCopyForOrraLineId(orraLineFromRestored.lineId);
    // #1173 done-gate: keep lastLineMemoryRefs in lockstep with lastLineId so
    // the served page exposes Orra's citation on restore just like on mint.
    state.npcs.orra.lastLineMemoryRefs = Array.isArray(restored.npcs.orra.lastLineMemoryRefs)
      ? restored.npcs.orra.lastLineMemoryRefs.filter((entry) => typeof entry === "string")
      : (state.npcs.orra.lastLineId === ORRA_FIRST_CONTACT_LINE_ID
          ? []
          : [state.npcs.orra.lastLineId]);
  }
  if (restored.save && typeof restored.save === "object") {
    state.save = { ...emptySave(), ...restored.save };
  }
  markStateDirty();
  renderText();
  publishState();
};

const {
  scene,
  camera,
  raycaster,
  pointer,
  renderer,
  composer,
  bloomPass,
  signLight,
  playerMesh,
  kiosk,
  screen,
  slotMesh,
  io,
  rain,
  kioskHitTargets,
  resize,
} = (() => {
  const kioskScene = createKioskScene(canvas);
  kioskSceneInitContract = kioskScene.sceneInitContract;
  return kioskScene;
})();

// F1 fix: cameraController depends on `camera`, which is destructured
// from createKioskScene above. Constructing it at module top-level
// (before the destructure) hit the TDZ and threw at module evaluation,
// so the served page couldn't boot. Construct it AFTER the destructure.
const cameraController = createCameraController({ camera, THREE });

const handleScenePointer = (event) => {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  state.interaction.lastPointer = {
    x: Math.round(event.clientX - rect.left),
    y: Math.round(event.clientY - rect.top),
  };
  markStateDirty();
  raycaster.setFromCamera(pointer, camera);
  if (
    canDeliverFromScenePointer(state.scene.beat)
    && raycaster.intersectObjects(kioskHitTargets, false).length > 0
  ) {
    event.preventDefault();
    deliverPacket("scene-kiosk-pointer");
  } else {
    publishState();
  }
};

movementOrchestrator.attachMobileMovePad({ root: movePad, knob: movePadKnob });

// Keep the move pad clear of the bottom .hud panel. The panel's height
// The presentation orchestrator keeps the mobile pad clear of dynamic HUD height.
presentationOrchestrator.observeHudClearance();

attachRuntimeInputAdapters({
  packetButton,
  acknowledgeRouteButton,
  skipRouteButton,
  deliverButton,
  canvas,
  document,
  window,
  state,
  IO_RETURN_TONE_OPTIONS,
  AFTERSIGN_TAP_CHOICE_SURFACE_SELECTOR,
  packetPress,
  packetMove,
  packetRelease,
  handleScenePointer,
  choose,
  // #2356 iter-2: the click/keyboard activation seam inside the adapter
  // commits SEALED through the SAME funnel the pointer path uses so
  // round-two red-tag runs registerPacketChoice + the red-tag copy
  // override + lastAction + the beat transition. Threading these two
  // closes the gap Soren flagged (AI008) between the shipped pointer
  // path and the non-pointer activation path.
  commitPacketOutcome,
  PACKET_OUTCOME,
  markStateDirty,
  markPointerIntent,
});

// Dedicated vigil controls use a narrow document-level delegate because
// runtime input adapters only own the DOM-reused packet/route controls.
attachVigilChoiceController({
  document,
  choose,
  applyTapConfirmFeel: (choiceId) => window.__game?.applyTapConfirmFeel?.(choiceId),
});
movementOrchestrator.attachKeyboardInput(window);
presentationOrchestrator.wireSoundButton();
let resetConfirmationPending = false;
let resetConfirmationTimeout = null;
const clearResetConfirmation = () => {
  resetConfirmationPending = false;
  if (resetConfirmationTimeout !== null) {
    window.clearTimeout(resetConfirmationTimeout);
    resetConfirmationTimeout = null;
  }
  resetButton.textContent = "Start fresh";
  resetButton.removeAttribute("data-reset-confirmation");
  cancelResetButton.hidden = true;
};
resetButton.addEventListener("click", () => {
  if (!resetConfirmationPending) {
    resetConfirmationPending = true;
    resetButton.textContent = "Confirm start fresh";
    resetButton.setAttribute("data-reset-confirmation", "pending");
    cancelResetButton.hidden = false;
    return;
  }
  clearResetConfirmation();
  void resetSliceSave({ coldRecognition: true });
});
cancelResetButton.addEventListener("click", clearResetConfirmation);
window.addEventListener("resize", resize, { passive: true });

// Background-open guard listener: fire an immediate hasFocus:false tick
// the moment the tab is hidden so the packet-intent controller freezes
// the hold in-flight, rather than waiting for the next rAF (which may
// never come while hidden, then batch-catches-up on resume — the exact
// path that used to commit OPENED without a real hold). packetTick
// already threads document.hidden into the controller; this just makes
// sure a snapshot lands at the visibility edge.
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state.interaction.packetIntent.active) {
    packetTick(performance.now());
  }
});

// #957: returning-session boot recognition. A restored DELIVERED save
// opens with Io acknowledging the return. The delivery-outcome fact's
// `object` is the packet outcome; the route-attention fact (via
// secondActionFromMemory) maps done→listened / skipped→skipped. A
// delivered save WITHOUT the outcome fact is a bare return —
// chooseIoReturningSessionLine({}) yields the bareReturn line.
armReturningSessionBootLine(Boolean(stored?.packet?.delivered));

// Boot complete: listeners wired + Io's kiosk line rendered. The scene
// is interactive (scene.ready) and her intro has been seen — a restored
// save keeps whatever it already recorded (#564 Phase 1).
state.scene.ready = true;
// #2819: surface the failed boot read (see `bootLoadFailed` above); the
// notice's retry button re-runs the authoritative read via reloadFromSave.
setLoadFailureNotice(bootLoadFailed);
if (!state.player.flags.io_intro_seen) {
  state.player.flags.io_intro_seen = true;
  markStateDirty();
}
renderText();
publishState();
resize();

let last = performance.now();
const tick = (now) => {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  // #1128: consume any pending recognition arm on the first tick that
  // actually fires. Stamping to rAF's `now` (not wall-clock at the
  // synchronous input.choose() moment) means the burst window is
  // measured from the FIRST composited frame — cold-start rAF
  // starvation can no longer make elapsedMs skip past the 67-333ms
  // burst window before any tick runs.
  if (pendingRecognitionArm) {
    memoryRecognitionBeatStartedAt = now;
    pendingRecognitionArm = false;
    framesDuringRecognitionBeat = 0;
  }
  stepMovementFixed(dt);
  const t = now / 1000;
  const kioskPulse = state.interaction.kioskPulse;
  const confirmStartedAt = state.interaction.confirmStartedAt;
  const failureStartedAt = state.interaction.failureStartedAt;
  const packetIntentSnapshot = state.interaction.packetIntent.active ? packetTick(now) : state.interaction.packetIntent;
  syncTargetLossFeedback(now, packetIntentSnapshot.active);
  const packetProgress = packetIntentSnapshot.progress;
  const confirmEnvelope = confirmStartedAt === null
    ? interactionConfirmEnvelopeAt(CONFIRM_FEEDBACK.durationMs, CONFIRM_FEEDBACK)
    : interactionConfirmEnvelopeAt(now - confirmStartedAt, CONFIRM_FEEDBACK);
  const confirmProgress = confirmEnvelope.progress;
  const confirmFalloff = confirmEnvelope.falloff;
  const confirmWobble = confirmEnvelope.wobble;
  const failureReducedMotion = prefersReducedMotion();
  const failureEnvelope = failureStartedAt === null
    ? failureStingEnvelopeAt(FAILURE_FEEDBACK.durationMs, FAILURE_FEEDBACK, {
        reducedMotion: failureReducedMotion,
      })
    : failureStingEnvelopeAt(now - failureStartedAt, FAILURE_FEEDBACK, {
        reducedMotion: failureReducedMotion,
      });
  const failureFalloff = failureEnvelope.falloff;
  const failureWobble = failureEnvelope.wobble;

  playerMesh.position.set(state.player.x, 0, state.player.z);
  playerMesh.rotation.y = state.player.facingRadians;
  kiosk.rotation.y = Math.sin(t * 0.6) * 0.025 + confirmWobble * 0.045;
  kiosk.scale.setScalar(1 + kioskPulse * 0.018 + confirmFalloff * 0.012);
  io.position.y = Math.sin(t * 1.7) * 0.025;
  const recognitionMotion = recognitionMotionAt(now);
  if (memoryRecognitionBeatStartedAt !== null) framesDuringRecognitionBeat += 1;
  syncRecognitionDomFeedback(now);
  impactBurstParticles = recognitionMotion.impactBurst.particles;
  presentationOrchestrator.syncImpactBurstDom(impactBurstParticles);
  if (recognitionMotion.impactBurst.chirp.shouldTrigger) {
    const chirpKey = Math.round((now - memoryRecognitionBeatStartedAt) * 1000) / 1000;
    if (lastImpactBurstChirpAt !== chirpKey) {
      lastImpactBurstChirpAt = chirpKey;
      triggerRecognitionImpactChirp(recognitionMotion.impactBurst.chirp);
    }
  }
  const rig = stepCameraRig(dt);
  cameraController.render({
    rig,
    recognitionDeltaMeters: recognitionMotion.cameraDeltaMeters,
    recognitionYawDegrees: recognitionMotion.cameraYawDegrees,
    confirmWobble,
    confirmKickWorldX: state.interaction.confirmFeedback.cameraKickWorldX,
    confirmKickDegrees: state.interaction.confirmFeedback.cameraKickDeg,
    failureWobble,
    failureKickWorldX: FAILURE_FEEDBACK.cameraKickWorldX,
    failureKickDegrees: FAILURE_FEEDBACK.cameraKickDeg,
  });
  sampleMemoryBeatCameraProbe();
  feedbackController.renderFrame({
    confirmEnvelope,
    failureEnvelope,
    failureWobble,
    failureFalloff,
    failureFeel: FAILURE_FEEDBACK,
  });
  screen.material.emissiveIntensity = 1.55 + Math.sin(t * 3.2) * 0.25 + kioskPulse * 1.2 + confirmFalloff * 0.7 + packetProgress * 0.65;
  slotMesh.material.emissiveIntensity = 0.7 + kioskPulse * 1.5 + confirmFalloff * 0.45 + packetProgress * 0.4;
  signLight.intensity = 7.4 + Math.sin(t * 2.4) * 0.8 + kioskPulse * 2.4 + confirmFalloff * 1.3 + recognitionMotion.signGlowBoost + packetProgress * 1.1;
  state.interaction.kioskPulse = Math.max(0, kioskPulse - dt * CONFIRM_FEEDBACK.pulseDecayPerSecond);
  if (confirmStartedAt !== null) {
    state.interaction.confirmFeedback.active = confirmProgress < 1;
    state.interaction.confirmFeedback.remainingMs = Math.max(0, Math.round(CONFIRM_FEEDBACK.durationMs - (now - confirmStartedAt)));
    // Envelope mirror (#1768 draft 6 — Soren's REQUEST_CHANGES): the
    // shipped CSS-var stamp at main.js:4159 is
    //   --confirm-shake-x = confirmEnvelope.hudShakeX - failureWobbleTerm
    // and a `page.evaluate(() => getComputedStyle(...))` poll races the
    // 220ms envelope against the CDP round-trip. Mirror the SAME
    // `hudShakeX` / `hudLiftY` / `reticleScale` values the CSS-var
    // stamp uses onto `state.interaction.confirmFeedback` on the same
    // frame `.active` flips, so an in-page rAF sampler can read the
    // envelope directly from `window.__game.interaction.confirmFeedback`
    // and kill the render-timing dependency. Sibling e2e
    // `aftersign/e2e/packet-confirm-feedback-played.spec.ts` reads
    // these exact keys; it asserts off `reticleScale` (monotonic
    // `> 1` while active — no zero-crossing), NOT `hudShakeX`
    // (which is `Math.round(wobble * hudShakePx)` and crosses zero
    // six times across the 220ms envelope — see draft-7 review).
    state.interaction.confirmFeedback.hudShakeX = confirmEnvelope.hudShakeX;
    state.interaction.confirmFeedback.hudLiftY = confirmEnvelope.hudLiftY;
    state.interaction.confirmFeedback.reticleScale = confirmEnvelope.reticleScale;
    // ROOT-CAUSE FIX (#1768 draft 8 — Soren's REQUEST_CHANGES on draft 7):
    // the three mirror writes above mutate `state.interaction.confirmFeedback`
    // in place but did NOT bump the publish version. `publishState()` at the
    // tail of this tick then hits its version guard
    // (`publishedStateVersion === statePublishVersion` — see publishState)
    // and early-returns the STALE `window.__game`, whose
    // `interaction.confirmFeedback` clone predates these writes (its
    // `reticleScale` is still `undefined` from boot). The in-page rAF sampler
    // in `aftersign/e2e/packet-confirm-feedback-played.spec.ts` reads
    // `window.__game.interaction.confirmFeedback.reticleScale`, sees
    // `undefined`, defaults to `1`, and `peakReticleScale > 1` never holds —
    // CI reds on the core assertion while `everActive`/`everDecayed` pass
    // (the confirm channel DOES fire; only the mirror never reaches the
    // published surface). Marking the state dirty on every active confirm
    // frame forces `publishState()` to re-clone, so the sampler sees the
    // live monotonic `reticleScale` (1 + falloff*(peak-1) > 1) on the same
    // frame `.active` is true — no zero-crossing, no CDP round-trip, no
    // frame-timing race.
    markStateDirty();
    if (confirmProgress >= 1) {
      state.interaction.confirmStartedAt = null;
    }
  }
  if (failureStartedAt !== null) {
    // Contract (packet-hold-threshold.spec.ts:42-52): failureFeedback is
    // `InteractionFeedback & { hudDropPx, flashAlpha, wobbleCycles, easing }`
    // where flashAlpha is the PINNED feel constant (0.34) — asserted with
    // `.toBe(0.34)`. Merging the full envelope leaks time-varying scaled
    // amplitudes (falloff * feel.flashAlpha, wobble, vignetteAlpha, …) into
    // the contract surface and flips the pinned value. Only fold runtime
    // *lifecycle* fields into state; the render call site already reads
    // scaled amplitudes off `failureEnvelope` directly (see failureSting
    // opacity above), so nothing else needs the per-frame values persisted.
    state.interaction.failureFeedback.active = failureEnvelope.active;
    state.interaction.failureFeedback.remainingMs = failureEnvelope.remainingMs;
    if (!failureEnvelope.active) {
      state.interaction.failureStartedAt = null;
    }
  }
  // Ambient modulation lives on the audio controller (see aftersign/audio.js);
  // it internally guards on whether startAmbientAudio() has run, so this is a
  // no-op before the AudioContext unlocks.
  if (audioController) {
    audioController.updateAmbient(t);
  }
  rain.children.forEach((drop, index) => {
    drop.position.y -= dt * (4.4 + (index % 5) * 0.38);
    if (drop.position.y < -2) {
      drop.position.y = 7.5;
    }
  });

  renderText();
  publishState();
  composer.render();
  // Pointer-to-render close-out: any `pointerdown` intent that
  // came in this frame gets folded into a sample against
  // `performance.now()` NOW that `composer.render()` has flushed
  // the pixels. This is the "played, not driven" half of the
  // feel contract — every real tap the player performs is
  // measured against the one-frame promise via the same primitive
  // the harness (bootWindowGame.ts) uses for its synthetic drives.
  drainPointerIntentsForRenderedFrame(performance.now());
};

startRuntimeLoop({ onFrame: tick });
