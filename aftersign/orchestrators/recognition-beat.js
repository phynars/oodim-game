// Recognition beat runtime extracted from aftersign/main.js (#3684).
export const createRecognitionBeatOrchestrator = (deps) => {
  const {
    state, markStateDirty, recognitionFeedbackEnvelopeAt,
    computeRecognitionDomFeedback, clearRecognitionDomFeedback,
    applyRecognitionDomFeedback, line, speaker, stateReadout,
    createCameraPoseSampler, CONFIRM_FEEDBACK, FAILURE_FEEDBACK,
    prefersReducedMotion, interactionConfirmEnvelopeAt, failureStingEnvelopeAt,
    computeKioskCameraTarget, DEFAULT_KIOSK_CAMERA_RIG, THREE,
    MEMORY_RECOGNITION_FEEDBACK,
  } = deps;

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
  // Midpoint of the envelope's chirp frame (anticipation 120ms + frame 4 at
  // 60fps = 186.7ms, frame length 16.7ms): src/recognitionFeedbackBridge.ts.
  const RECOGNITION_CHIRP_POINT_MS = 120 + 4.5 * (1000 / 60);
  // #3594: one audible cue per player route. Both deliverPacket() and
  // advance() arm the recognition clock, so keying the cue on the clock
  // alone chirped twice on delivery -> Return to Io. Only the return
  // recognition beat (advance(), also the reload->return path) owes the
  // cue; the delivery beat keeps its visual accent silent. The flag is
  // consumed when the cue fires, so a later clock reset cannot re-fire it.
  let recognitionCueOwed = false;
  // Which arm owns the recognition clock: "delivery" (deliverPacket) or
  // "return" (advance). A fast Return to Io re-arms the clock before the
  // delivery beat's timeout lands; that timeout must not then null the
  // return beat's clock (it did, swallowing the return beat's cue).
  let recognitionClockOwner = null;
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


  return {
    buildRecognitionBeatReport,
    publishRecognitionBeatReport,
    recognitionEnvelopeAt,
    recognitionMotionAt,
    syncRecognitionDomFeedback,
    startMemoryBeatCameraProbe,
    sampleMemoryBeatCameraProbe,
    finishMemoryBeatCameraProbe,
    firstPacketSealedForIoFinal,
    get memoryBeatCameraProbe() { return memoryBeatCameraProbe; },
    get memoryRecognitionBeatStartedAt() { return memoryRecognitionBeatStartedAt; },
    set memoryRecognitionBeatStartedAt(value) { memoryRecognitionBeatStartedAt = value; },
    get framesDuringRecognitionBeat() { return framesDuringRecognitionBeat; },
    set framesDuringRecognitionBeat(value) { framesDuringRecognitionBeat = value; },
    get impactBurstParticles() { return impactBurstParticles; },
    set impactBurstParticles(value) { impactBurstParticles = value; },
    get recognitionDomFeedback() { return recognitionDomFeedback; },
    set recognitionDomFeedback(value) { recognitionDomFeedback = value; },
  };
};
