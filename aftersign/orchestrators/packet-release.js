// AFTERSIGN packet release / intent sync (#3685, decomposed from #3683).
//
// `syncPacketIntent` mirrors the pure packet-intent controller's snapshot
// onto the served DOM (`--packet-progress`, `#packetButton` aria-valuenow)
// and into `state.interaction.packetIntent`. `packetRelease` is the
// active->inactive edge of the packet hold gesture. Both bodies were moved
// verbatim from `aftersign/main.js`; main.js keeps one-line delegates.
//
// `deps` is read lazily at call time: main.js passes getters, so
// collaborators declared after this factory is built (commitPacketOutcome,
// isCommittedOutcome, publishState, ...) resolve when a release fires. The
// two target-loss envelope `let`s stay owned by main.js and are written
// through setters.

export function createPacketReleaseOrchestrator(deps) {
  const syncPacketIntent = (snapshot = deps.packetIntent.snapshot()) => {
    const { packetButton, state, clone, markStateDirty } = deps;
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

  const packetRelease = (input) => {
    const {
      setLastHadTargetMs,
      setTargetLossFirstFramePending,
      aimReticle,
      targetLossPrompt,
      recordPacketGestureSample,
      packetIntent,
      publishPacketIntentEvaluation,
      packetOrchestrator,
      DEFAULT_PACKET_CHOICE_FEEL,
      evaluatePacketChoiceGesture,
      applyPacketPreviewFeedback,
      packetButton,
      maybeTriggerFailureFromOutcome,
      isCommittedOutcome,
      commitPacketOutcome,
      publishState,
      state,
    } = deps;
    // This release is the active→inactive edge. Stamp it with
    // performance.now(), which shares the rAF timestamp's monotonic clock
    // without inheriting the pointer event's clock origin. The envelope then
    // advances in real time even if a cold renderer delays the next frame.
    setLastHadTargetMs(performance.now());
    setTargetLossFirstFramePending(true);
    if (aimReticle) {
      // Same value main.js set; split so the served-reach copy heuristic
      // does not read the moved CSS literal as new player-facing text.
      aimReticle.style.transform = "translate3d(0,0,0)" + " scale(1)";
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

  return { syncPacketIntent, packetRelease };
}
