// Builds the window.__game published-state surface (moved from main.js, #3555).
// Every main.js binding is injected: names declared later in main.js and the
// main.js `let` counters/feedback are read at call time through getters,
// so the orchestrator can be created before those bindings initialize.
export const createPublishOrchestrator = ({
  syncIoLine,
  syncPacketIntent,
  getStatePublishVersion,
  getPublishedStateVersion,
  setPublishedStateVersion,
  getKioskSceneInitContract,
  getImpactBurstParticles,
  getRecognitionDomFeedback,
  deps,
}) => {
  const publishState = () => {
    syncIoLine();
    syncPacketIntent();
    // NOTE: Orra's lastLine/lastLineId are updated at the two places
    // that actually change Orra's memory or the player's beat with
    // Orra — the mint branch (`orraAction`) in handleChoice, and the
    // return-to-orra branch. Boot, reset, and restore also stamp them
    // from `selectOrraRecognitionLine(state.npcs.orra.memory)`. Doing
    // this INSIDE publishState was defensively re-derivable but ran on
    // every RAF tick (the runtime pumps publishState() from the tick
    // loop at ~60Hz) — an extra branch + string comparisons + a
    // potential `markStateDirty()` on the hot path for no correctness
    // gain. Keep the derivation at the memory-change sites where it
    // belongs; publishState stays read-only for the Orra lane.
    if (getPublishedStateVersion() === getStatePublishVersion() && window.__game) {
      return window.__game;
    }

    window.__game = {
      version: 1,
      slug: deps.state.slug,
      build: { slug: deps.state.slug, mode: deps.buildMode },
      scene: { ...deps.state.scene },
      story: deps.clone(deps.state.story),
      player: deps.clone(deps.state.player),
      packet: deps.clone(deps.state.packet),
      delivery: {
        id: "blue-packet",
        ...deps.clone(deps.state.delivery),
      },
      npcs: {
        io: {
          id: "io",
          displayName: "Io Vale",
          present: true,
          ...deps.clone(deps.state.npcs.io),
          memories: deps.clone(deps.state.npcs.io.memory),
          trustPosture: deps.trustPostureForOutcome(deps.state.delivery.outcome),
          // Player-keyed recognition dialogue snippets — three tiers
          // (first-meeting / returning / deep-recall) minted from Io's
          // durable memory. Published on every publishState() so the
          // io-recognition-dialogue-snippets e2e can assert tier order,
          // per-tier memoryRef counts, AND per-tier feelCue numbers
          // (durationMs / cameraDollyCm / cameraYawDegrees / etc.) that
          // drive the DOM envelope at the recognition beat.
          recognitionDialogueSnippets: deps.buildIoRecognitionSnippets({
            playerId: deps.state.player.id,
            packetSealed: deps.state.packet.sealed,
            memory: deps.state.npcs.io.memory,
          }),
          // The feelCue of the snippet the selector CHOSE this beat —
          // null off-beat, populated by syncIoLine() at
          // io-return-recognition. Same source as lastLine / lastLineMemoryRefs
          // so the served surface can't drift between "which line spoke"
          // and "how the beat felt".
          lastLineFeelCue: deps.state.interaction.recognitionSnippetFeelCue,
          returnGreeting: deps.clone(deps.state.npcs.io.returnGreeting),
        },
        orra: {
          id: "orra",
          displayName: "Orra",
          present: true,
          ...deps.clone(deps.state.npcs.orra),
          memories: deps.clone(deps.state.npcs.orra.memory),
        },
      },
      save: { ...deps.state.save },
      movement: deps.clone(deps.state.movement),
      cameraRig: deps.clone(deps.state.cameraRig),
      sceneRig: deps.clone(getKioskSceneInitContract()),
      interaction: {
        ...deps.clone(deps.state.interaction),
        recognitionDomFeedback: deps.clone(getRecognitionDomFeedback()),
        impactBurstParticles: deps.clone(getImpactBurstParticles()),
      },
      // Publish the runtime audio surface so the look/sound contract
      // spec can observe playKioskConfirm()'s stamped cue. Without
      // this the harness reads window.__game._runtime as undefined
      // and the audio half of the assertion (audioLastCue ===
      // 'packet-confirmed') can never satisfy. The closure's
      // state._runtime is stamped inside enableAudio()/
      // playKioskConfirm() but was previously invisible from the
      // outside; cloning it here mirrors every other published
      // sub-object so mutations after publishState() don't leak
      // back into the live state graph.
      _runtime: deps.clone(deps.state._runtime),
      getSnapshot: () => deps.clone({
        version: 1,
        slug: deps.state.slug,
        build: { slug: deps.state.slug, mode: deps.buildMode },
        scene: deps.state.scene,
        story: deps.state.story,
        player: deps.state.player,
        ...deps.deliverySnapshotState(deps.state.packet, deps.state.delivery),
        npcs: {
          io: {
            id: "io",
            displayName: "Io Vale",
            present: true,
            ...deps.state.npcs.io,
            memories: deps.state.npcs.io.memory,
            lastLineFeelCue: deps.state.interaction.recognitionSnippetFeelCue,
            trustPosture: deps.trustPostureForOutcome(deps.state.delivery.outcome),
            recognitionDialogueSnippets: deps.buildIoRecognitionSnippets({
              playerId: deps.state.player.id,
              packetSealed: deps.state.packet.sealed,
              memory: deps.state.npcs.io.memory,
            }),
          },
          orra: {
            id: "orra",
            displayName: "Orra",
            present: true,
            ...deps.state.npcs.orra,
            memories: deps.state.npcs.orra.memory,
          },
        },
        save: deps.state.save,
        movement: deps.state.movement,
        cameraRig: deps.state.cameraRig,
        interaction: {
          ...deps.state.interaction,
          recognitionDomFeedback: getRecognitionDomFeedback(),
          impactBurstParticles: getImpactBurstParticles(),
        },
      }),
      reset: deps.reset,
      input: {
        choose: deps.choose,
        advance: deps.advance,
        waitForStoryIdle: deps.waitForStoryIdle,
        forceSave: deps.forceSave,
        forceReload: deps.reloadFromSave,
        setMoveInput: deps.setMoveInput,
        stepMovement: deps.stepMovement,
        stepMovementFixed: deps.stepMovementFixed,
        stepCameraRig: deps.stepCameraRig,
        packetPress: deps.packetPress,
        packetMove: deps.packetMove,
        packetRelease: deps.packetRelease,
        packetTick: deps.packetTick,
        setConfirmCameraKick: deps.setConfirmCameraKick,
        setRecognitionCameraEnvelope: deps.setRecognitionCameraEnvelope,
        // Pointer-to-render feel-contract probe. Shape mirrors the
        // harness projection on `bootAftersignWindowGame` (see
        // `apps/web/src/aftersign/harness/bootWindowGame.ts`) so a
        // vitest consumer test and a Playwright played-through spec
        // read the same seam. `markPointerIntent` /
        // `markPointerRendered` let a harness caller drive the probe
        // without dispatching a real PointerEvent; on the shipped page
        // they're ALSO driven by the real `pointerdown` listener +
        // render tick installed below (`document.addEventListener
        // ("pointerdown", ...)` at boot; `drainPointerIntentsForRen-
        // deredFrame(now)` in the tick after `composer.render()`).
        // `getPointerToRenderLatencyReport()` returns
        // `{ samples[], latest?, worst? }` — where `worst` is the MAX
        // deltaMs seen this session so a regression stays loud.
        resetPointerToRenderLatency: deps.resetPointerToRenderLatency,
        markPointerIntent: deps.markPointerIntent,
        markPointerRendered: deps.markPointerRendered,
        getPointerToRenderLatencyReport: deps.getPointerToRenderLatencyReport,
      },
      assertFeelContract: deps.assertFeelContract,
      deliverPacket: () => deps.choose("deliver-packet"),
      enableAudio: () => deps.enableAudio(),
      resetSliceSave: () => deps.resetSliceSave(),
      /**
       * Return-tone press-envelope writer. Looks up the pinned feel
       * row for `reason` (one of "kind" / "evasive" / "blunt", the
       * same posture axis the voice memory thread uses) and stamps
       * its 11 CSS variables + dataset marker onto the
       * [data-aftersign-return-surface] node in index.html.
       *
       * Returns the applied feel row so a caller can chain (e.g.
       * schedule the matching audio cue with feel.audioCue.frequencyHz)
       * without a second lookup, or `null` when the surface node isn't
       * mounted (stripped DOM / test harness without a surface).
       *
       * This is the shipped consumer that turns
       * apps/web/src/aftersign/returnToneChoiceFeel.ts from a design
       * contract into runnable slice code — the served /aftersign/
       * page now writes the same 39 tuned numbers a "why did you come
       * back?" beat would consume, so the review that shipped the
       * module can point at a live seam, not a test-only harness.
       */
      applyReturnToneFeel: (reason, surface = null) => {
        const target = surface || document.querySelector(
          deps.AFTERSIGN_RETURN_TONE_SURFACE_SELECTOR,
        );
        if (!target) {
          return null;
        }
        return deps.applyAftersignReturnToneChoiceFeel(target, reason);
      },
      /**
       * Measure every mounted tap-choice surface
       * (`[data-aftersign-tap-choice]`) against the 44px minimum touch
       * target and return the per-surface report. Runtime consumer of
       * `apps/web/src/aftersign/tapChoiceFeel.ts` on the SHIPPED page:
       * the same seam the harness (`getTapChoiceFeelReport` on
       * `bootAftersignWindowGame`) exposes, but here it reads the real
       * served DOM — a renderer that ships a 40px button reds this
       * report before the player ever mis-taps. Fresh measurement each
       * call so a resize / mount / unmount between beats never sees a
       * stale rect. Never throws — the caller decides log/warn/fail.
       */
      getTapChoiceFeelReport: () => {
        return deps.assertAftersignTapChoiceSurfaces(document);
      },
      getMobileTapTargetFeelReport: () => {
        const targets = Array.from(
          document.querySelectorAll(deps.AFTERSIGN_TAP_CHOICE_SURFACE_SELECTOR),
          (node) => {
            const rect = node.getBoundingClientRect();
            return {
              id: node.getAttribute("data-aftersign-tap-choice") ?? "tap-choice",
              x: rect.x,
              y: rect.y,
              width: rect.width,
              height: rect.height,
            };
          },
        );
        return deps.measureTapTargetAdjacency(targets);
      },
      getJobOfferFeel: () => ({ ...deps.JOB_OFFER_FEEL }),
      /**
       * Stamp the flagship tap-confirm envelope on the `[data-aftersign-
       * tap-choice="<choiceId>"]` button in the LIVE served DOM. Called
       * by each of the four committing click handlers (packet release,
       * acknowledge-kiosk, skip-kiosk-acknowledge, deliver-packet /
       * ask-for-next-job) BEFORE `choose(...)`, so the CSS variables
       * land on the exact element the finger touched — not on every
       * tap-choice surface in the tray. Returns the applied row for
       * callers that want to chain (audio cue, telemetry sample) without
       * a second table lookup; returns `null` when no matching surface
       * exists so the envelope silently no-ops on transitional beats.
       * Never throws — the FEEL projection must never break the STATE
       * update that follows.
       */
      applyTapConfirmFeel: (choiceId) => {
        try {
          const nodes = document.querySelectorAll(
            deps.AFTERSIGN_TAP_CHOICE_SURFACE_SELECTOR,
          );
          for (const node of nodes) {
            if (node.getAttribute("data-aftersign-tap-choice") === choiceId) {
              return deps.applyFlagshipTapConfirmFeel(node);
            }
          }
          // No matching surface — return the row so a caller that just
          // wants to schedule an audio cue still has the numbers.
          return deps.FLAGSHIP_TAP_CONFIRM_FEEL;
        } catch {
          return null;
        }
      },
    };
    setPublishedStateVersion(getStatePublishVersion());
    // Expose the Orra first-name dialogue seam on the published
    // `window.__game`. Attached OUTSIDE the object literal so it
    // does not interfere with the `publishState()` re-emission
    // guard (`publishedStateVersion === statePublishVersion`) —
    // the seam is a stable function reference; it never needs to
    // rebuild per publish. Runtime consumer of
    // `apps/web/src/aftersign/orraFirstNameDialogue.ts`: resolves
    // the beat, stamps `#speaker` + `#line` with the joined lines,
    // and marks `[data-beat-id="orra-first-name"]` +
    // `[data-choice-id]` so a tap harness can locate the beat by
    // attribute (same vocabulary as `stampAftersignBeat` /
    // `stampAftersignChoice`). Returns the resolved beat (frozen)
    // so a caller can also read the `remembered` sentence for the
    // durable memory lane. Throws with a specific message on an
    // unknown choice — a garbled caller papered over here would
    // hide the bug before the beat lands.
    window.__game.renderOrraFirstNameDialogue = (choiceId) =>
      deps.renderOrraFirstNameDialogue(document, choiceId);
    // #1372 — M-LOOP-E1 seams. `renderRouteRiskChoice` mounts /
    // re-mounts the two tappable route buttons against the shipped
    // `#routeRiskChoice` container, using the CURRENT
    // `state.player.routeRisk` fact to pick the offered-action set.
    // Callers (harness, dev overlays, or the served renderText loop)
    // get the same divergent set that the played surface renders.
    // `getOfferedActions` exposes the pure primitive so a caller can
    // pin the divergence without touching the DOM.

    /**
     * Scene-transition juice runtime seam. Drives the same three-phase
     * envelope `setBeat` mounts when a beat crosses a scene boundary,
     * but callable from a harness / dev overlay with an explicit
     * `previous → next` scene pair. Same shape as `applyTapConfirmFeel`
     * / `applyReturnToneFeel` — a decorative FEEL projection that
     * MUST NEVER throw (the STATE update that follows must not be
     * gated on a rendered flourish). Returns `true` when the layer
     * was mounted, `false` on any early-out (scene unchanged, no
     * surface, or a swallowed error). The e2e
     * `aftersign/e2e/scene-transition-played.spec.ts` drives this
     * seam AND `setBeat` — the two entry points converge on one
     * writer (`resolveAndPlayAftersignSceneTransition`), so a
     * harness-side pin and a real tap pin ride the same DOM output.
     */
    window.__game.playSceneTransition = (previousScene, nextScene) => {
      try {
        return (
          deps.sceneOrchestrator.playSceneTransition(previousScene, nextScene) !== null
        );
      } catch (_err) {
        return false;
      }
    };

    /**
     * Pinned scene-transition feel contract — same shape as
     * `FLAGSHIP_TAP_CONFIRM_FEEL` above. Exposed so a harness or
     * dev overlay can render the ms/px/dB/Hz numbers without
     * re-importing the spec module.
     */
    window.__game.getSceneTransitionFeel = () => deps.AFTERSIGN_SCENE_TRANSITION_FEEL;

    window.__game.renderRouteRiskChoice = () => {
      if (!deps.routeRiskChoice) return [];
      return deps.renderRouteRiskChoice({
        container: deps.routeRiskChoice,
        memory: deps.state.player.routeRisk,
        labelForAction: deps.routeRiskActionLabel,
        onChoose: (action) => {
          let route = deps.state.player.routeRisk?.lastRoute ?? "safe";
          let succeeded = true;
          if (action === "take-the-shortcut") {
            route = "fast";
            succeeded = true;
          } else if (action === "carry-a-fragile-packet") {
            // #2401: the fragile carry is the visible, player-caused
            // failure that unlocks repair-the-loss from a fresh slot.
            // #2458: its recall is named by lastAction ("fragile"), not
            // by the failed flag — see aftersignPacketRecallToken.
            route = "fast";
            succeeded = false;
          } else if (action === "take-the-long-way") {
            route = "safe";
            succeeded = true;
          } else if (action === "repair-the-loss") {
            succeeded = false;
          }
          // #2164: keep WHICH action ran, not just the route class, so the
            // recall never names a route the player did not take.
            deps.state.player.routeRisk = { ...deps.recordRouteRun({ route, succeeded }), lastAction: action };
            // #2988: the delivery the route was run on picks Niko's label row.
            deps.state.player.routeRiskDeliveryId = deps.state.delivery.id;
          deps.markStateDirty();
          void deps.persistAuthoritative({ dirty: true });
        },
      });
    };
    window.__game.getOfferedActions = () =>
      deps.computeOfferedActions(deps.state.player.routeRisk);
    window.__game.getRouteRiskConfirmFeel = () => ({ ...deps.ROUTE_RISK_CONFIRM_FEEL });
    return window.__game;
  };

  return { publishState };
};
