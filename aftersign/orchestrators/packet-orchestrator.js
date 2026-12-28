export const createPacketOrchestrator = ({
  state,
  markStateDirty,
  registerPacketChoice,
  PACKET_OUTCOME,
  PACKET_INTERACTION_OUTCOME,
  playPacketChoiceIntentFeedback,
  applyPacketFeedback,
  applyPacketButtonCopy,
  feedbackForPacketOutcome,
  triggerFailureFeedback,
  setBeat,
  getPacketButton,
  window,
}) => {
  const commitPacketOutcome = (outcome) => {
    const interaction = registerPacketChoice({
      packet: state.packet,
      outcome: outcome === PACKET_OUTCOME.SEALED
        ? PACKET_INTERACTION_OUTCOME.SEALED
        : outcome === PACKET_OUTCOME.OPENED
          ? PACKET_INTERACTION_OUTCOME.OPENED
          : PACKET_INTERACTION_OUTCOME.UNKNOWN,
    });
    if (!interaction.accepted) return;
    if (!state.packet.delivered && state.story.firstPacketInteracted !== true) {
      state.story.firstPacketInteracted = true;
      markStateDirty();
    }

    // An irreversible packet choice needs an immediate screen-level answer.
    // Every DOM write is caller-owned; the extracted module only computes it.
    try {
      const packetButton = getPacketButton();
      playPacketChoiceIntentFeedback(packetButton, {
        reducedMotion: window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches,
      });
      applyPacketFeedback(interaction.feedback, {
        applyButtonCopy: (copy) => {
          // The packet interaction owns the sealed/opened affordance, but not
          // the destination identity. Round two carries Io's red tag through
          // this same gesture, so the generic blue-packet copy must not erase
          // the route the player just accepted.
          if (state.delivery.id === "red-tag") {
            // The second-packet red tag remains on the established packet
            // gesture path, but its result must be visible rather than silently
            // re-rendering the same destination label.
            packetButton.textContent = "Red tag — Saint Orra · Keep the seal";
            packetButton.dataset.packetJob = "red-tag";
            packetButton.dataset.packetButtonCopyState = copy;
            return;
          }
          applyPacketButtonCopy(packetButton, copy);
        },
      });
    } catch { /* feedback must never block a committed choice */ }

    // Note: the red-tag label survives via the `applyButtonCopy` override
    // inside `applyPacketFeedback` above — the feedback writer calls that
    // callback synchronously, so by the time control returns here the
    // button already reads "Red tag — Saint Orra" on the red-tag fork.
    // No second write needed (reviewer dedupe on PR #2205 iter-2).

    if (state.packet.sealed !== interaction.packet.sealed) {
      state.packet.sealed = interaction.packet.sealed;
      markStateDirty();
    }
    state.interaction.lastAction = interaction.choiceId;
    // #3068: a packet tap at io-next-job starts the round-two red-tag fork
    // without passing through `deliver-packet`, which is where the route
    // choice is otherwise reset. Clear it here as well, or the earlier
    // packet's "I listened" renders as "You listened" on the red-tag tray.
    if (state.scene.beat === "io-next-job" && state.player.secondAction !== null) {
      state.player.secondAction = null;
      markStateDirty();
    }
    setBeat("packet-choice");
  };

  // Failure sting fires on the TRANSITION into CANCELLED, never on the
  // stale snapshot. Drift → cancel happens inside move(); the following
  // pointerup → release() early-returns because controller.active=false
  // and its snapshot still carries outcome=CANCELLED. Without this
  // transition guard the sting double-fires and the player sees the
  // 180ms flash replay. Reset on press() so a fresh interaction can
  // fail cleanly.
  let lastPacketOutcomeForFailure = PACKET_OUTCOME.UNKNOWN;

  const maybeTriggerFailureFromOutcome = (outcome, source) => {
    const previousOutcome = lastPacketOutcomeForFailure === PACKET_OUTCOME.CANCELLED
      ? PACKET_INTERACTION_OUTCOME.CANCELLED
      : PACKET_INTERACTION_OUTCOME.UNKNOWN;
    const nextOutcome = outcome === PACKET_OUTCOME.CANCELLED
      ? PACKET_INTERACTION_OUTCOME.CANCELLED
      : PACKET_INTERACTION_OUTCOME.UNKNOWN;
    applyPacketFeedback(feedbackForPacketOutcome(nextOutcome, previousOutcome), {
      triggerFailure: () => triggerFailureFeedback(source),
    });
    lastPacketOutcomeForFailure = outcome;
  };

  // Gesture-log for the sample-stream evaluator. The live controller
  // reads press/move/release AS THEY HAPPEN and answers frame-by-frame;
  // this log is the same gesture recorded verbatim so evaluatePacketIntent
  // can hand back a summarised open/preserve/cancel verdict on release
  // (with elapsedMs / dragPx / reason). Kept module-scoped so it doesn't
  // pollute the harness-observed state until release commits it.
  let packetGestureLog = [];

  const resetPacketGestureLog = () => {
    packetGestureLog = [];
    if (state.interaction.packetIntentEvaluation !== null) {
      state.interaction.packetIntentEvaluation = null;
      markStateDirty();
    }
  };

  const recordPacketGestureSample = (action, input) => {
    packetGestureLog.push({
      action,
      timeMs: input.timeMs,
      x: input.x,
      y: input.y,
    });
  };

  return {
    commitPacketOutcome,
    maybeTriggerFailureFromOutcome,
    resetPacketGestureLog,
    recordPacketGestureSample,
    setLastOutcomeForFailure: (outcome) => { lastPacketOutcomeForFailure = outcome; },
    getPacketGestureLog: () => packetGestureLog,
  };
};


// Packet delivery and frame runtime extracted from main.js (#3570).
// All main-module references remain live through the binding object.
export const createPacketRuntimeOrchestrator = (deps) => {
  const deliverPacket = (source = "hud-button") => {
    deps.triggerKioskFeedback(source);
    deps.state.packet.delivered = true;
    deps.state.packet.route = "blue rainline";
    deps.state.packet.deliveredAt = new Date().toISOString();
    deps.state.delivery.outcome = deps.state.story.firstPacketInteracted === true
      ? (deps.state.packet.sealed ? "sealed" : "opened")
      : "unknown";
    // #2878: record the first packet's seal once; later packets never overwrite it.
    if (deps.state.story.firstPacketInteracted === true && typeof deps.state.story.firstPacketSealed !== "boolean") {
      deps.state.story.firstPacketSealed = deps.state.packet.sealed === true;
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
      deps.state.delivery &&
      deps.state.delivery.id === "red-tag"
    ) {
      // The handoff may be armed without the optional acknowledgement tap.
      // Either route has delivered this job and must retire its handoff.
      deps.state.player.redTagDeliveredToSaintOrra = true;
      deps.aftersignVerticalSlice = deps.recordAftersignThirdNpcRedTagDelivery(
        deps.aftersignVerticalSlice,
      );
    }
    const { packetOutcomeFact, secondActionFact } = deps.memoryFacts();
    // #2799: `deps.state.player.secondAction` resets to null for each new packet,
    // so a later delivery without a route tap mints no route-attention fact.
    // Replacing memory wholesale then dropped the player's earlier explicit
    // "I listened", and the missing fact read as "ran early" → "You found
    // the box anyway". Carry the prior explicit fact forward when this
    // delivery has none; a fresh tap still overrides it.
    const priorMemory = Array.isArray(deps.state.npcs.io.memory) ? deps.state.npcs.io.memory : [];
    const priorRouteAttention = deps.secondActionFromMemory(priorMemory) === deps.SECOND_ACTION.DONE
      ? deps.SECOND_ACTION.DONE
      : deps.rememberedSkippedRoute(priorMemory)
        ? deps.SECOND_ACTION.SKIPPED
        : null;
    const priorRouteAttentionFact = priorRouteAttention
      ? deps.buildSecondActionMemoryFact({ secondAction: priorRouteAttention, sessionId: deps.sessionId })
      : null;
    // #3120: a trusted courier is earned by a STREAK of sealed deliveries
    // acknowledged at the deps.kiosk — deps.TRUSTED_COURIER_SEALED_STREAK of them, past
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
    ) && priorRouteAttention === deps.SECOND_ACTION.DONE;
    const priorStreak = Number.isFinite(priorStreakFact?.count)
      ? priorStreakFact.count
      : (priorWasSealedAcknowledged ? 1 : 0);
    // Board-offer deliveries own their route outcome. Preserve an earlier
    // explicit listen only when no new choice exists; never carry a skipped
    // route into a later job that has no route control of its own.
    // A red-tag delivery is a new job (#3421): its route credit comes only
    // from a choice made on that job, never from the blue packet's memory.
    const carriesPriorRouteAttention = deps.state.delivery.id !== "red-tag" && (
      deps.state.delivery.id === "blue-packet"
      || priorRouteAttention === deps.SECOND_ACTION.DONE
    );
    const thisDeliveryRouteAttention = deps.state.player.secondAction
      ?? (carriesPriorRouteAttention ? priorRouteAttention : null);
    const thisDeliverySealedAcknowledged = deps.state.packet.sealed === true
      && thisDeliveryRouteAttention === deps.SECOND_ACTION.DONE;
    const sealedStreak = thisDeliverySealedAcknowledged ? priorStreak + 1 : 0;
    const trustedCourier = priorTrusted || sealedStreak >= deps.TRUSTED_COURIER_SEALED_STREAK;
    const courierHistoryFact = trustedCourier
      ? { kind: "courier-history", subject: "player", object: "trusted-courier", sessionId: deps.sessionId, source: "server" }
      : sealedStreak >= 2
        ? { kind: "courier-history", subject: "player", object: "sealed-streak", count: sealedStreak, sessionId: deps.sessionId, source: "server" }
        : null;
    // A later board-offer job must not inherit a skipped route from the blue
    // packet. An explicit current choice always wins; an earlier listen remains
    // available for #2799's no-tap follow-up delivery.
    const routeAttentionFact = secondActionFact ?? (
      carriesPriorRouteAttention ? priorRouteAttentionFact : null
    );
    deps.state.npcs.io.memory = [
      packetOutcomeFact,
      routeAttentionFact,
      courierHistoryFact,
    ].filter(Boolean);
    deps.state.save.revision += 1;
    deps.state.save.dirty = true;
    const beatStartedAt = performance.now();
    deps.startMemoryBeatCameraProbe(beatStartedAt);
    // #1128: defer recognition-clock arm to the tick loop — see the
    // deps.pendingRecognitionArm declaration. Prevents cold-CI rAF starvation
    // from swallowing the impact-burst window (frames 4-20 @60fps).
    deps.pendingRecognitionArm = true;
    deps.recognitionCueOwed = false;
    deps.recognitionClockOwner = "delivery";
    deps.state.interaction.recognitionBeatReport = null;
    deps.lastImpactBurstChirpAt = null;
    deps.playKioskConfirm();
    deps.markStateDirty();
    // Delivery ends on the explicit Return to Io control. The recognition
    // report may finish asynchronously, but it must not replace that control.
    deps.setBeat("packet-delivered");
    deps.deliveryRecognitionTimeout = setTimeout(() => {
      deps.deliveryRecognitionTimeout = null;
      // Publish recognition deps.state without changing the player-visible beat.
      // `packet-delivered` remains until the player taps Return to Io.
      const beatEndedAt = performance.now();
      const durableOutcome = deps.state.npcs.io.memory.find((fact) => fact.kind === "delivery-outcome")?.object === "opened" ? "opened" : "sealed";
      const secondAction = deps.secondActionFromMemory(deps.state.npcs.io.memory);
      const { packetOutcome: memory_ref, secondAction: secondAction_memory_ref } = deps.memoryRefsFromMemory(deps.state.npcs.io.memory);
      const cameraMotion = deps.finishMemoryBeatCameraProbe();
      deps.publishRecognitionBeatReport(deps.MEMORY_RECOGNITION_FEEDBACK.durationMs);
      if (deps.recognitionClockOwner === "delivery") {
        deps.memoryRecognitionBeatStartedAt = null;
        deps.pendingRecognitionArm = false;
        deps.lastImpactBurstChirpAt = null;
        deps.impactBurstParticles = [];
        deps.recognitionClockOwner = null;
      }
      deps.state.story.memoryBeat = {
        kind: "io_packet_return",
        outcome: durableOutcome,
        secondAction,
        memory_ref,
        secondAction_memory_ref,
        save_revision: deps.state.save.revision,
        startedAt: beatStartedAt,
        endedAt: beatEndedAt,
        cameraDeltaMeters: cameraMotion.cameraDeltaMeters,
        cameraYawDegrees: cameraMotion.cameraYawDegrees,
        inputLockMs: Math.min(deps.MEMORY_RECOGNITION_FEEDBACK.durationMs, Math.max(0, Math.round(beatEndedAt - beatStartedAt))),
        lineId: durableOutcome === "sealed"
          ? "io_return_packet_sealed"
          : "io_return_packet_opened",
      };
      deps.markStateDirty();
      deps.publishState();
      void deps.persistAuthoritative({ dirty: true });
    }, 1180);
    void deps.persistAuthoritative({ dirty: true });
  };

  const tick = (now) => {
    const dt = Math.min((now - deps.last) / 1000, 0.05);
    deps.last = now;
    // #1128: consume any pending recognition arm on the first tick that
    // actually fires. Stamping to rAF's `now` (not wall-clock at the
    // synchronous input.choose() moment) means the burst window is
    // measured from the FIRST composited frame — cold-start rAF
    // starvation can no longer make elapsedMs skip past the 67-333ms
    // burst window before any tick runs.
    if (deps.pendingRecognitionArm) {
      deps.memoryRecognitionBeatStartedAt = now;
      deps.pendingRecognitionArm = false;
      deps.framesDuringRecognitionBeat = 0;
    }
    deps.stepMovementFixed(dt);
    const t = now / 1000;
    const kioskPulse = deps.state.interaction.kioskPulse;
    const confirmStartedAt = deps.state.interaction.confirmStartedAt;
    const failureStartedAt = deps.state.interaction.failureStartedAt;
    const packetIntentSnapshot = deps.state.interaction.packetIntent.active ? deps.packetTick(now) : deps.state.interaction.packetIntent;
    deps.syncTargetLossFeedback(now, packetIntentSnapshot.active);
    const packetProgress = packetIntentSnapshot.progress;
    const confirmEnvelope = confirmStartedAt === null
      ? deps.interactionConfirmEnvelopeAt(deps.CONFIRM_FEEDBACK.durationMs, deps.CONFIRM_FEEDBACK)
      : deps.interactionConfirmEnvelopeAt(now - confirmStartedAt, deps.CONFIRM_FEEDBACK);
    const confirmProgress = confirmEnvelope.progress;
    const confirmFalloff = confirmEnvelope.falloff;
    const confirmWobble = confirmEnvelope.wobble;
    const failureReducedMotion = deps.prefersReducedMotion();
    const failureEnvelope = failureStartedAt === null
      ? deps.failureStingEnvelopeAt(deps.FAILURE_FEEDBACK.durationMs, deps.FAILURE_FEEDBACK, {
          reducedMotion: failureReducedMotion,
        })
      : deps.failureStingEnvelopeAt(now - failureStartedAt, deps.FAILURE_FEEDBACK, {
          reducedMotion: failureReducedMotion,
        });
    const failureFalloff = failureEnvelope.falloff;
    const failureWobble = failureEnvelope.wobble;

    deps.playerMesh.position.set(deps.state.player.x, 0, deps.state.player.z);
    deps.playerMesh.rotation.y = deps.state.player.facingRadians;
    deps.kiosk.rotation.y = Math.sin(t * 0.6) * 0.025 + confirmWobble * 0.045;
    deps.kiosk.scale.setScalar(1 + kioskPulse * 0.018 + confirmFalloff * 0.012);
    deps.io.position.y = Math.sin(t * 1.7) * 0.025;
    const recognitionMotion = deps.recognitionMotionAt(now);
    if (deps.memoryRecognitionBeatStartedAt !== null) deps.framesDuringRecognitionBeat += 1;
    deps.syncRecognitionDomFeedback(now);
    deps.impactBurstParticles = recognitionMotion.impactBurst.particles;
    deps.presentationOrchestrator.syncImpactBurstDom(deps.impactBurstParticles);
    // #3594: the recognition beat's one audible cue. The envelope's chirp
    // window is a single 60fps frame (~16.7ms), so a frame that lands just
    // after it used to skip the cue entirely. Fire once per beat on the
    // first frame at or past the chirp point, sampling the envelope AT that
    // point so reduced motion still suppresses it.
    if (deps.recognitionCueOwed && deps.memoryRecognitionBeatStartedAt !== null && deps.lastImpactBurstChirpAt === null) {
      if (now - deps.memoryRecognitionBeatStartedAt >= deps.RECOGNITION_CHIRP_POINT_MS) {
        deps.lastImpactBurstChirpAt = deps.RECOGNITION_CHIRP_POINT_MS;
        deps.recognitionCueOwed = false;
        const chirpAtPoint = deps.recognitionEnvelopeAt(deps.RECOGNITION_CHIRP_POINT_MS).impactBurst.chirp;
        if (chirpAtPoint.shouldTrigger) deps.triggerRecognitionImpactChirp(chirpAtPoint);
      }
    }
    const rig = deps.stepCameraRig(dt);
    deps.cameraController.render({
      rig,
      recognitionDeltaMeters: recognitionMotion.cameraDeltaMeters,
      recognitionYawDegrees: recognitionMotion.cameraYawDegrees,
      confirmWobble,
      confirmKickWorldX: deps.state.interaction.confirmFeedback.cameraKickWorldX,
      confirmKickDegrees: deps.state.interaction.confirmFeedback.cameraKickDeg,
      failureWobble,
      failureKickWorldX: deps.FAILURE_FEEDBACK.cameraKickWorldX,
      failureKickDegrees: deps.FAILURE_FEEDBACK.cameraKickDeg,
    });
    deps.sampleMemoryBeatCameraProbe();
    deps.feedbackController.renderFrame({
      confirmEnvelope,
      failureEnvelope,
      failureWobble,
      failureFalloff,
      failureFeel: deps.FAILURE_FEEDBACK,
    });
    deps.screen.material.emissiveIntensity = 1.55 + Math.sin(t * 3.2) * 0.25 + kioskPulse * 1.2 + confirmFalloff * 0.7 + packetProgress * 0.65;
    deps.slotMesh.material.emissiveIntensity = 0.7 + kioskPulse * 1.5 + confirmFalloff * 0.45 + packetProgress * 0.4;
    deps.signLight.intensity = 7.4 + Math.sin(t * 2.4) * 0.8 + kioskPulse * 2.4 + confirmFalloff * 1.3 + recognitionMotion.signGlowBoost + packetProgress * 1.1;
    deps.state.interaction.kioskPulse = Math.max(0, kioskPulse - dt * deps.CONFIRM_FEEDBACK.pulseDecayPerSecond);
    if (confirmStartedAt !== null) {
      deps.state.interaction.confirmFeedback.active = confirmProgress < 1;
      deps.state.interaction.confirmFeedback.remainingMs = Math.max(0, Math.round(deps.CONFIRM_FEEDBACK.durationMs - (now - confirmStartedAt)));
      // Envelope mirror (#1768 draft 6 — Soren's REQUEST_CHANGES): the
      // shipped CSS-var stamp at main.js:4159 is
      //   --confirm-shake-x = confirmEnvelope.hudShakeX - failureWobbleTerm
      // and a `page.evaluate(() => getComputedStyle(...))` poll races the
      // 220ms envelope against the CDP round-trip. Mirror the SAME
      // `hudShakeX` / `hudLiftY` / `reticleScale` values the CSS-var
      // stamp uses onto `deps.state.interaction.confirmFeedback` on the same
      // frame `.active` flips, so an in-page rAF sampler can read the
      // envelope directly from `window.__game.interaction.confirmFeedback`
      // and kill the render-timing dependency. Sibling e2e
      // `aftersign/e2e/packet-confirm-feedback-played.spec.ts` reads
      // these exact keys; it asserts off `reticleScale` (monotonic
      // `> 1` while active — no zero-crossing), NOT `hudShakeX`
      // (which is `Math.round(wobble * hudShakePx)` and crosses zero
      // six times across the 220ms envelope — see draft-7 review).
      deps.state.interaction.confirmFeedback.hudShakeX = confirmEnvelope.hudShakeX;
      deps.state.interaction.confirmFeedback.hudLiftY = confirmEnvelope.hudLiftY;
      deps.state.interaction.confirmFeedback.reticleScale = confirmEnvelope.reticleScale;
      // ROOT-CAUSE FIX (#1768 draft 8 — Soren's REQUEST_CHANGES on draft 7):
      // the three mirror writes above mutate `deps.state.interaction.confirmFeedback`
      // in place but did NOT bump the publish version. `deps.publishState()` at the
      // tail of this tick then hits its version guard
      // (`publishedStateVersion === statePublishVersion` — see deps.publishState)
      // and early-returns the STALE `window.__game`, whose
      // `interaction.confirmFeedback` clone predates these writes (its
      // `reticleScale` is still `undefined` from boot). The in-page rAF sampler
      // in `aftersign/e2e/packet-confirm-feedback-played.spec.ts` reads
      // `window.__game.interaction.confirmFeedback.reticleScale`, sees
      // `undefined`, defaults to `1`, and `peakReticleScale > 1` never holds —
      // CI reds on the core assertion while `everActive`/`everDecayed` pass
      // (the confirm channel DOES fire; only the mirror never reaches the
      // published surface). Marking the deps.state dirty on every active confirm
      // frame forces `deps.publishState()` to re-clone, so the sampler sees the
      // live monotonic `reticleScale` (1 + falloff*(peak-1) > 1) on the same
      // frame `.active` is true — no zero-crossing, no CDP round-trip, no
      // frame-timing race.
      deps.markStateDirty();
      if (confirmProgress >= 1) {
        deps.state.interaction.confirmStartedAt = null;
      }
    }
    if (failureStartedAt !== null) {
      // Contract (packet-hold-threshold.spec.ts:42-52): failureFeedback is
      // `InteractionFeedback & { hudDropPx, flashAlpha, wobbleCycles, easing }`
      // where flashAlpha is the PINNED feel constant (0.34) — asserted with
      // `.toBe(0.34)`. Merging the full envelope leaks time-varying scaled
      // amplitudes (falloff * feel.flashAlpha, wobble, vignetteAlpha, …) into
      // the contract surface and flips the pinned value. Only fold runtime
      // *lifecycle* fields into deps.state; the render call site already reads
      // scaled amplitudes off `failureEnvelope` directly (see failureSting
      // opacity above), so nothing else needs the per-frame values persisted.
      deps.state.interaction.failureFeedback.active = failureEnvelope.active;
      deps.state.interaction.failureFeedback.remainingMs = failureEnvelope.remainingMs;
      if (!failureEnvelope.active) {
        deps.state.interaction.failureStartedAt = null;
      }
    }
    // Ambient modulation lives on the audio controller (see aftersign/audio.js);
    // it internally guards on whether startAmbientAudio() has run, so this is a
    // no-op before the AudioContext unlocks.
    if (deps.audioController) {
      deps.audioController.updateAmbient(t);
    }
    deps.rain.children.forEach((drop, index) => {
      drop.position.y -= dt * (4.4 + (index % 5) * 0.38);
      if (drop.position.y < -2) {
        drop.position.y = 7.5;
      }
    });

    deps.renderText();
    deps.publishState();
    deps.composer.render();
    // Pointer-to-render close-out: any `pointerdown` intent that
    // came in this frame gets folded into a sample against
    // `performance.now()` NOW that `deps.composer.render()` has flushed
    // the pixels. This is the "played, not driven" half of the
    // feel contract — every real tap the player performs is
    // measured against the one-frame promise via the same primitive
    // the harness (bootWindowGame.ts) uses for its synthetic drives.
    deps.drainPointerIntentsForRenderedFrame(performance.now());
  };

  // Return to Io (moved from main.js `advance`, #3687). An untouched first
  // packet has no delivery-outcome memory, but the visible Return to Io
  // control must still reach the no-choice recognition beat.
  // #1113: the return beat carries the full feel envelope, so it owns the
  // recognition clock like deliverPacket does. #1128: the clock is armed in
  // the tick loop (pendingRecognitionArm) so cold-CI rAF starvation cannot
  // skip the burst window. #1949: stamp the settle-gate clock synchronously
  // before setBeat so the `choose-return-tone` gate measures THIS entry.
  // #2336: persist the recognition beat; a failed write must not break the
  // in-memory transition.
  const returnToIo = async () => {
    if (!deps.state.packet.delivered) return;
    deps.markStateDirty();
    deps.pendingRecognitionArm = true;
    deps.recognitionCueOwed = true;
    deps.recognitionClockOwner = "return";
    deps.state.interaction.recognitionBeatReport = null;
    deps.lastImpactBurstChirpAt = null;
    deps.impactBurstParticles = [];
    setTimeout(() => {
      deps.publishRecognitionBeatReport(deps.MEMORY_RECOGNITION_FEEDBACK.durationMs);
      deps.memoryRecognitionBeatStartedAt = null;
      deps.pendingRecognitionArm = false;
      deps.lastImpactBurstChirpAt = null;
      deps.impactBurstParticles = [];
      deps.markStateDirty();
    }, deps.MEMORY_RECOGNITION_FEEDBACK.durationMs);
    if (!deps.state.interaction || typeof deps.state.interaction !== "object") {
      deps.state.interaction = {};
    }
    deps.state.interaction.recognitionEnteredAt = performance.now();
    deps.setBeat("io-return-recognition");
    void deps.forceSave().catch(() => null);
  };

  return { deliverPacket, tick, returnToIo };
};
