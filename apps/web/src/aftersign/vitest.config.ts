import { defineConfig } from "vitest/config";

// Glob discovery for the apps/web aftersign vitest lane
// (`npm run test:unit:aftersign`, run from the repo root).
//
// App-local specs under `apps/web/src/aftersign/` are picked up by a glob.
//
// For `packages/` we use an explicit allow-list because the directory mixes
// two test styles at the same depth:
//   - vitest specs (import { describe, it } from "vitest")
//   - plain-TS assertion runners (use top-level `describe`/`test` as
//     node-runner globals, no vitest import)
// A glob would pull in both and vitest would throw
// `ReferenceError: describe is not defined` on the runner files
// (e.g. ioFirstArrival.test.ts, ioRecognitionBeat.test.ts,
// ioReturningSession.test.ts at `packages/aftersign/src/`). The allow-list
// below is every file under `packages/` that imports from "vitest".
export default defineConfig({
  test: {
    environment: "jsdom",
    include: [
      "apps/web/src/aftersign/**/*.test.ts",
      // packages/aftersign vitest specs (top-level — the 3 runner-style
      // *.test.ts at the same depth are deliberately excluded)
      "packages/aftersign/src/computeOfferedJobs.test.ts",
      "packages/aftersign/src/interactionConfirm.test.ts",
      "packages/aftersign/src/jobOfferActionFingerprint.test.ts",
      "packages/aftersign/src/storyStateHarness.test.ts",
      "packages/aftersign/src/feel/interactionConfirm.spec.ts",
      // packages/aftersign vitest specs (narrative-triage)
      "packages/aftersign/src/narrative-triage/io-first-route-lines.test.ts",
      "packages/aftersign/src/narrative-triage/io-interaction-confirm.test.ts",
      "packages/aftersign/src/narrative-triage/io-memory-lines.test.ts",
      "packages/aftersign/src/narrative-triage/io-recognition-beat.test.ts",
      "packages/aftersign/src/narrative-triage/io-returning-memory-surface.test.ts",
      "packages/aftersign/src/narrative-triage/io-slice-copy.test.ts",
      "packages/aftersign/src/narrative-triage/orra-memory-lines.test.ts",
      "packages/aftersign/src/narrative-triage/orra-recognition-beat.test.ts",
      "packages/aftersign/src/narrative-triage/orra-returning-memory-surface.test.ts",
      // packages/flagship vitest specs
      "packages/flagship/src/packetSeal.test.ts",
      // aftersign/src vitest specs (explicit allow-list — most siblings
      // there are pure-runner bundles without a vitest import)
      // #2511 — Io skipped-route recognition writer + memory gate
      "aftersign/src/ioRouteReturnRender.test.js",
      // Legacy route-only fast saves render no packet recall
      "aftersign/src/aftersignPacketRecallLegacy.test.js",
      // #2517 — Episode 1 ending card renders bell, outcome line, recall
      "aftersign/src/episodeOneEnding.test.js",
      // PR #3015 F1 — Act I current-content message survives per-frame renders
      "aftersign/src/episodeTwoActOneEnding.test.js",
      // #3058 — job selection and Act I ending share one orchestration boundary
      "aftersign/src/episodeTwoActOneOrchestrator.test.js",
      // #3349 — fork-less second jobs never speak the first run's route line
      "aftersign/src/aftersignRouteOutcomeCopy.test.js",
      // Io's final Act III line keyed by first-packet seal + door choice
      "aftersign/src/ioFinalDialogue.test.js",
      // #2988 — Niko names the route label the player tapped
      "aftersign/src/nikoThread.test.js",
      // #3095 — Night Post DOM composition extracted from main.js
      "aftersign/src/nightPostRenderer.test.js",
      // #2710 — return-action feedback controller extracted from main.js
      "aftersign/src/presentation/ioReturnActionFeedbackController.test.js",
      // #3190 — stale Bell Archive handoff must not reappear beside Maud
      "aftersign/src/presentation/terminalEndingRenderer.test.js",
      // #2766 — per-player memory replica must not seed a cold slot
      "aftersign/src/runtime/playerMemory.test.js",
      // Return-surface swipe guard — a 300px drag-release never commits
      "aftersign/src/runtime/returnSurfaceSwipeGuard.test.js",
      // #3674 — shared press-control mounting helper attaches each control once
      "aftersign/src/pressControlMountHelper.test.js",
      // #2910 — runs tsc over aftersign/tsconfig.apps-web.json inside vitest
      "aftersign/test/appsWebTypecheck.test.ts",
      // #3524 — accepted-job ack renders through the servedIoDialogue adapter
      "aftersign/test/aftersignJobAcceptedRender.adapter.test.ts",
      // #3541 — episode + dialogue-scroll orchestrators extracted from main.js
      "aftersign/test/aftersignEpisodeDialogueOrchestrators.test.ts",
      // #3543 / PR #3556 F2 — packet orchestrator behavior with injected deps
      "aftersign/test/aftersignPacketOrchestrator.test.ts",
      // #3220 — orchestrators barrel re-exports every orchestrator module
      "aftersign/test/aftersignOrchestratorsBarrel.test.ts",
      // #3781 — choice orchestrator consumes grouped main.js interfaces
      "aftersign/test/choiceOrchestratorInterfaces.test.ts",
      // #3791 — Pac-Man swipe never cancels a non-cancelable touchend
      "pacman/src/game/input.test.ts",
      // #3792 — Pac-Man loss reveals visible game-over message + recovery buttons
      "pacman/src/gameOverActions.test.ts",
    ],
  },
});
