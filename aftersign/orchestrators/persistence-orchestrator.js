import {
  createPersistHelpers,
  createStoragePersistence,
} from "../src/runtime/persistence.js";

// Keeps persistence mechanics out of the game composition root while callers
// retain player-visible recovery behavior as injected callbacks.
export const createPersistenceOrchestrator = ({
  storage,
  storageKey,
  state,
  slot,
  clone,
  markStateDirty,
  writeAuthoritativeSave,
  getRedTagDeliveredToThirdNpc,
  getLastSeenBucket,
  onAuthoritativeSaveFailure,
  onAuthoritativeSaveSuccess,
}) => {
  const { writeStored } = createStoragePersistence({ storage, storageKey });
  const persistence = createPersistHelpers({
    state,
    slot,
    clone,
    markStateDirty,
    writeStored,
    writeAuthoritativeSave,
    getRedTagDeliveredToThirdNpc,
    getLastSeenBucket,
  });

  const persistAuthoritative = async (options) => {
    const persisted = await persistence.persistAuthoritative(options);
    if (!persisted) {
      onAuthoritativeSaveFailure();
      return false;
    }
    await onAuthoritativeSaveSuccess();
    return true;
  };

  return {
    buildPersistPayload: persistence.buildPersistPayload,
    persist: persistence.persist,
    persistAuthoritative,
  };
};

// #3568: forceSave / reloadFromSave / resetSliceSave / reset moved verbatim from
// main.js. Every main.js top-level binding they touch is read through `deps`
// (a getter/setter object built in main.js, read at call time).
export const createSavePersistenceOrchestrator = (deps) => {
  const forceSave = async () => {
    if (deps.breakMode === "local-only-save") {
      // #2715: `persist()` owns the local storage write AND reports a
      // caught storage error via a `false` return. On failure, preserve
      // dirty state + surface a non-blocking notice so the player knows
      // the next save will retry; on success, clear any stale notice.
      const persisted = deps.persist({ dirty: false });
      if (!persisted) {
        deps.state.save.dirty = true;
        deps.setSaveFailureNotice(true);
        deps.markStateDirty();
        deps.renderText();
        deps.publishState();
        return false;
      }
      deps.setSaveFailureNotice(false);
      deps.state.save.authority = "local-fallback";
      deps.state.save.lastLoadProof = {
        source: "local-fallback",
        revision: deps.state.save.revision,
        playerId: deps.state.player.id,
      };
      deps.markStateDirty();
      deps.renderText();
      deps.publishState();
      return true;
    }

    const persisted = await deps.persistAuthoritative({ dirty: false });
    if (!persisted) {
      deps.state.save.dirty = true;
      deps.setSaveFailureNotice(true, { authoritative: true });
      deps.markStateDirty();
      deps.renderText();
      deps.publishState();
      return false;
    }
    deps.setSaveFailureNotice(false);
    deps.state.save.lastLoadProof = {
      source: "server",
      revision: deps.state.save.revision,
      playerId: deps.state.player.id,
    };
    deps.markStateDirty();
    deps.renderText();
    deps.publishState();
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
    const playerId = deps.state.player.id;

    if (clearLocalState) {
      window.localStorage.removeItem(deps.storageKey);
    }

    let authoritativeSave = null;
    if (deps.breakMode !== "local-only-save") {
      try {
        authoritativeSave = await deps.readAuthoritativeSave({ slot: deps.slot, playerId });
      } catch {
        deps.setLoadFailureNotice(true);
        deps.renderText();
        deps.publishState();
        return;
      }
    }
    deps.setLoadFailureNotice(false);
    const saved = authoritativeSave;

    if (saved || clearLocalState || deps.breakMode === "local-only-save") {
      deps.ioSecondPacketResponseLine = null;
      deps.ioSecondPacketPointerChoiceId = null;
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
      if (!clearLocalState && deps.breakMode !== "local-only-save") {
        return;
      }
      deps.state.story.currentNpcId = null;
      deps.state.story.memoryBeat = null;
      deps.state.scene.beat = "packet-offered";
      // #736: clear the second-action flag too — otherwise a hard
    // reset could inherit the prior slice's kiosk acknowledgement
    // and mint a route-attention fact the new player never chose.
    deps.state.player.secondAction = null;
    // Match resetSliceSave() shape (line ~1205) so the hard-reset
      // branch is consistent: `sealed: true` is the boot default and
      // `delivery.outcome: "unknown"` is what an unstarted slice
      // reports. The prior draft preserved packet.sealed via spread
      // while resetting delivery.outcome — Ivy flagged that as an
      // inconsistency on #675.
      deps.state.packet = {
        delivered: false,
        route: null,
        sealed: true,
        deliveredAt: null,
      };
      deps.state.delivery = { id: "blue-packet", outcome: "unknown" };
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
      deps.state.save = {
        ...deps.emptySave(),
        authority: authoritativeSave ? "server" : "local-fallback",
        lastLoadProof: {
          source: null,
          revision: null,
          playerId,
        },
      };
      // Hard reset: no delivered save survives, so no returning-session
      // override may survive either.
      deps.armReturningSessionBootLine(false);
      deps.markStateDirty();
      deps.renderText();
      deps.publishState();
      return;
    }

    deps.state.player = {
      ...deps.state.player,
      ...saved.player,
      flags: {
        ...deps.state.player.flags,
        ...(saved.player?.flags ?? {}),
      },
    };
    // A restored mute silences interaction voices; publish it before any
    // gesture creates the (lazy) audio controller.
    deps.state._runtime.audio.interactionMuted = deps.state.player.musicMuted === true;
    deps.state.packet = { ...deps.state.packet, ...saved.packet };
    deps.state.save.lastSeenBucket = deps.coerceLastSeenBucket(saved.save?.lastSeenBucket);
    deps.state.npcs.io.returnGreeting = deps.selectIoReturnGreeting(deps.state.save.lastSeenBucket);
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
      ?? (deps.state.player?.secondPacketHandoffAccepted ? "red-tag" : "blue-packet");
    const hasInteractedWithFirstPacket = deps.state.story.firstPacketInteracted === true;
    deps.state.delivery = {
      id: restoredDeliveryId,
      outcome: saved.delivery?.outcome || (deps.state.packet.delivered && hasInteractedWithFirstPacket
        ? (deps.state.packet.sealed ? "sealed" : "opened")
        : "unknown"),
    };
    // #3393 AC-4: restoring a red tag preserves the visible sealed action.
    if (restoredDeliveryId === "red-tag" && deps.packetButton) {
      deps.packetButton.textContent = "Red tag — Saint Orra · Keep the seal";
      deps.packetButton.dataset.packetJob = "red-tag";
    }
    // #2446 — restore the third-NPC red-tag-delivery flag from the save
    // through the authored recorder, so a reload after a completed
    // red-tag delivery re-arms the `#aftersignRedTagRecipientLine`
    // render block with the acknowledgment line (not the default
    // greeting). `saved.redTagDeliveredToThirdNpc` is an optional field
    // written by `encodeAftersignDurableSave`.
    deps.aftersignVerticalSlice = saved.redTagDeliveredToThirdNpc === true
      ? deps.recordAftersignThirdNpcRedTagDelivery(deps.createAftersignVerticalSliceState())
      : deps.createAftersignVerticalSliceState();
    // Red-guard hook (#653): drop-memory deliberately loses Io's
    // persisted memory on reload so the harness can prove it would
    // catch a dropped-memory regression. No-op when breakMode is "".
    deps.state.npcs.io.memory = deps.breakMode === "drop-memory"
      ? []
      : (Array.isArray(saved.memory) && saved.memory.length > 0
          ? deps.clone(saved.memory)
          : Array.isArray(saved.npcs?.io?.memory)
            ? deps.clone(saved.npcs.io.memory)
            : []);
    // Red-guard hook (M-ORRA done-gate): deliberately drop Orra memory
    // on restore so the harness can prove recognition-loss goes red.
    deps.state.npcs.orra.memory = deps.breakMode === "orra-dropped"
      ? []
      : deps.coerceOrraRecognitionMemory(saved.npcs?.orra?.memory);
    // publishState no longer re-derives Orra's spoken surface per
    // frame (see the comment above `syncIoLine` in publishState) —
    // stamp lastLineId/lastLine at every load site so the surface
    // is consistent by construction, not by frame-loop drift.
    const orraLineFromSaved = deps.selectOrraRecognitionLine(deps.state.npcs.orra.memory);
    deps.state.npcs.orra.lastLineId = orraLineFromSaved.lineId;
    deps.state.npcs.orra.lastLine = deps.lineCopyForOrraLineId(orraLineFromSaved.lineId);
    deps.state.npcs.orra.lastLineMemoryRefs = orraLineFromSaved.lineId === deps.ORRA_FIRST_CONTACT_LINE_ID
      ? []
      : [orraLineFromSaved.lineId];
    deps.state.save = { ...deps.emptySave(), ...saved.save, dirty: false };
    deps.state.save.authority = authoritativeSave ? "server" : "local-fallback";
    deps.state.save.lastLoadProof = {
      source: authoritativeSave ? "server" : "local-fallback",
      revision: deps.state.save.revision,
      playerId: deps.state.player.id,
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
    deps.state.scene.beat = deps.restoreFlagshipBeat({
      savedBeat: saved.beat,
      packetDelivered: deps.state.packet.delivered,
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
      && ioNextJobStamp.playerId === deps.state.player.id
    ) {
      deps.state.scene.beat = "io-next-job";
      if (
        !deps.state.player.returnReason
        && typeof ioNextJobStamp.returnReason === "string"
        && deps.IO_RETURN_TONE_OPTIONS.some((o) => o.id === ioNextJobStamp.returnReason)
      ) {
        deps.state.player.returnReason = ioNextJobStamp.returnReason;
      }
    }

    // In-page reload of a delivered save must recognize the returning
    // player exactly like a real page reload does — re-arm the #957
    // boot override from the restored memory + beat.
    deps.armReturningSessionBootLine(Boolean(deps.state.packet.delivered));

    // Reset recognition activity synchronously after restore, in the same
    // tick the reload returns (no RAF race for the flagship reset spec).
    // `state.interaction.recognitionFeedback` is deliberately LEFT ALONE: it
    // is amplitude CONFIG for the NEXT beat, not beat activity. Zeroing it
    // kills the returning-session camera feel (io-recognition-return-visual-
    // feel floor); re-arming it to the authored values breaks the measured-
    // vs-canned gate in io-recognition-memory-beat-contract, which zeroes it
    // and then forceReloads. Preserving it satisfies both.
    const recognitionReset = deps.resetRecognitionAfterReload({
      clearDomFeedback: () => deps.clearRecognitionDomFeedback({
        lineNode: deps.line,
        speakerNode: deps.speaker,
        stateReadoutNode: deps.stateReadout,
      }),
      clearFeelCueVars: () => deps.applyIoRecognitionFeelCueVars(null),
    });
    deps.memoryRecognitionBeatStartedAt = recognitionReset.memoryRecognitionBeatStartedAt;
    deps.pendingRecognitionArm = recognitionReset.pendingRecognitionArm;
    deps.lastImpactBurstChirpAt = recognitionReset.lastImpactBurstChirpAt;
    deps.impactBurstParticles = recognitionReset.impactBurstParticles;
    deps.framesDuringRecognitionBeat = recognitionReset.framesDuringRecognitionBeat;
    deps.recognitionDomFeedback = recognitionReset.recognitionDomFeedback;
    deps.state.interaction.recognitionBeatReport = recognitionReset.recognitionBeatReport;
    deps.state.interaction.recognitionSnippetFeelCue = recognitionReset.recognitionSnippetFeelCue;

    deps.markStateDirty();
    deps.renderText();
    deps.publishState();
  };

  // `coldRecognition` is set only by the player's confirmed Start fresh tap
  // (#3099). The harness reset (`__game.resetSliceSave`) is a setup step that
  // places a returning player before the memory-citing dialogue, so it must not
  // suppress recognition of facts minted after it.
  const resetSliceSave = async ({ coldRecognition = false, keepMusic = false } = {}) => {
    deps.resetConfirmationPending = false;
    deps.resetButton.textContent = "Start fresh";
    deps.resetButton.removeAttribute("data-reset-confirmation");
    const musicMutedBeforeReset = deps.state.player.musicMuted === true;
    // Start fresh returns music to its cold-boot state: the audio runtime is
    // stopped and cleared (not just relabelled), so "Enable music" is true.
    // Replay Episode 1 (#3491) restarts the story, not the player's sound
    // choice, so it keeps music playing/muted exactly as the player left it.
    if (keepMusic) {
      // Leave the audio runtime and the sound button untouched.
    } else if (deps.audioController) {
      deps.audioController.resetMusic();
    } else {
      deps.presentationOrchestrator.syncMusicButton({ started: false, muted: false });
      // The lazy audio controller publishes this once it exists; before the
      // first gesture, Start fresh still carries the player's mute.
      deps.state._runtime.audio.interactionMuted = musicMutedBeforeReset;
    }
    window.localStorage.removeItem(deps.storageKey);
    await deps.clearAuthoritativeSave({ slot: deps.slot, playerId: deps.state.player.id });
    deps.packetIntent.reset();
    deps.resetPacketGestureLog();
    deps.state.scene.beat = "packet-offered";
    deps.ioSecondPacketResponseLine = null;
    deps.ioSecondPacketPointerChoiceId = null;
    deps.state.story.currentNpcId = null;
    deps.state.story.memoryBeat = null;
    // Start fresh must leave the terminal ending: without this, renderText's
    // endingId early return and lineForBeat's ending branch keep the page
    // dead on the ending card until a manual reload (Mara PR #2569 F1).
    deps.state.story.endingId = null;
    deps.state.story.maudBellArchiveEndingId = null;
    deps.state.story.maudBellArchiveName = null;
    deps.state.story.maudBellArchiveDoorOpen = false;
    // PR #2880 F1: the door choice is saved with the Act II ending, so Start
    // fresh must clear it too, or a replayed ending renders it already chosen.
    deps.state.story.doorChoice = null;
    deps.state.story.firstPacketSealed = null;
    deps.state.story.firstPacketInteracted = false;
    // Keep the next return free of prior-run recognition after a player's
    // confirmed Start fresh. This marker is cleared when the player chooses
    // Io's return tone.
    deps.state.story.freshStartRecognition = coldRecognition === true;
    // PR #2909 F1: Start fresh must leave the Night Post too — otherwise
    // lineForBeat keeps taking the continuation branch and persistence saves
    // episodeTwoNightPost:true again.
    deps.state.story.episodeTwoNightPost = false;
    deps.state.story.episodeTwoActOneEnded = false;
    deps.state.story.nikoShortcutAnswer = null;
    // PR #3053 F1: the accepted Episode 2 job is durable too; without this a
    // replayed Night Post renders "Accepted" before Accept is tapped.
    deps.state.story.episodeTwoAcceptedJobId = null;
    // #3055 — Start fresh must also drop the Unaddressed Child's answer, or
    // a replayed Act I ending card re-renders the named line before the
    // question is asked again.
    deps.state.story.unaddressedChildAnswer = null;
    // PR #3699 F1: the Act III Follow/Decline answer is durable too; without
    // this a replayed end card recalls the prior run's answer and the call
    // buttons stay dead (the handler returns early once an answer is set).
    deps.state.story.unaddressedChildCallAnswer = null;
    // PR #3412 F1: the "Enter the first door" flag is durable too; without this
    // a replayed Act II opening skips the Unaddressed Child's question and
    // renders "The First Door" first, and persistence re-saves it.
    deps.state.story.episodeTwoActTwoContinued = false;
    deps.state.story.episodeTwoFirstDoorStep = null;
    deps.state.story.episodeTwoActThreeEntered = false;
    deps.state.story.episodeTwoLetterDeliveredSceneId = null;
    deps.state.story.episodeTwoActThreeChildChoice = null;
    // PR #3815 F2: the Episode 3 scene is durable too; a fresh run must not
    // restore it.
    deps.state.story.episodeThreeSceneId = null;
    // #3046: Start fresh must also clear the visible route selections. The
    // receipt and reused-button affordances are module/DOM state rather than
    // durable state, so a fresh run cannot rely on a delivery id changing.
    deps.clearVisibleRouteSelections();
    // The first-contact control is also updated imperatively after its tap.
    // Restore its cold-run projection here so a completed prior run cannot
    // leave the fresh run's visible Orra opener disabled.
    const meetOrraButton = document.getElementById("meetOrraButton");
    if (meetOrraButton) {
      meetOrraButton.disabled = false;
      meetOrraButton.textContent = "Meet Saint Orra — talk first; Episode 1 continues";
    }
    { 
      const endingHost = document.getElementById("episodeOneEnding");
      while (endingHost?.firstChild) endingHost.removeChild(endingHost.firstChild);
      endingHost?.removeAttribute("data-continuation");
    }
    deps.state.player = {
      id: deps.bootstrapPlayerId,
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
    deps.state.packet = { delivered: false, route: null, sealed: true, deliveredAt: null };
    deps.state.delivery = { id: "blue-packet", outcome: "unknown" };
    // #3605: the third-NPC red-tag delivery flag is module state, not part of
    // `state`. Start fresh must clear it too, or a replayed run's board pick
    // reads the prior run's delivered red tag and swaps the accepted one.
    deps.aftersignVerticalSlice = deps.createAftersignVerticalSliceState();
    // The packet button is an imperative visible projection, so restore its
    // blue-packet identity alongside the fresh state instead of letting the
    // previous red-tag DOM label survive the reset.
    if (deps.packetButton) {
      deps.packetButton.dataset.packetJob = "blue-packet";
      deps.applyPacketButtonCopy(deps.packetButton, "idle");
    }
    deps.state.npcs.io.memory = [];
    deps.state.npcs.io.lastLineMemoryRefs = [];
    deps.state.npcs.orra.memory = [];
    deps.state.npcs.orra.lastLineId = deps.ORRA_FIRST_CONTACT_LINE_ID;
    deps.state.npcs.orra.lastLine = deps.lineCopyForOrraLineId(deps.ORRA_FIRST_CONTACT_LINE_ID);
    deps.state.npcs.orra.lastLineMemoryRefs = [];
    deps.state.save = deps.emptySave();
    deps.movementOrchestrator.resetMovementState();
    deps.state.interaction.lastAction = null;
    deps.state.interaction.lastPointer = null;
    deps.state.interaction.kioskPulse = 0;
    deps.state.interaction.confirmCount = 0;
    deps.state.interaction.confirmStartedAt = null;
    deps.state.interaction.failureStartedAt = null;
    deps.state.interaction.confirmFeedback = {
      ...deps.CONFIRM_FEEDBACK,
      active: false,
      remainingMs: 0,
    };
    deps.state.interaction.recognitionFeedback = {
      ...deps.MEMORY_RECOGNITION_FEEDBACK,
    };
    deps.impactBurstParticles = [];
    deps.lastImpactBurstChirpAt = null;
    deps.state.interaction.failureFeedback = {
      ...deps.FAILURE_FEEDBACK,
      active: false,
      remainingMs: 0,
      kind: null,
    };
    deps.memoryRecognitionBeatStartedAt = null;
    deps.pendingRecognitionArm = false;
    deps.recognitionCueOwed = false;
    deps.recognitionDomFeedback = {
      active: false,
      signGlowPx: 0,
      sealGlowPx: 0,
      rainRimAlpha: 0,
      hapticScale: 1,
      warmth: 0,
    };
    deps.clearRecognitionDomFeedback({
      lineNode: deps.line,
      speakerNode: deps.speaker,
      stateReadoutNode: deps.stateReadout,
    });
    deps.packetOrchestrator.setLastOutcomeForFailure(deps.PACKET_OUTCOME.UNKNOWN);
    deps.markStateDirty();
    deps.syncPacketIntent();
    document.documentElement.style.setProperty("--confirm-shake-x", "0px");
    document.documentElement.style.setProperty("--confirm-shake-y", "0px");
    document.documentElement.style.setProperty("--confirm-reticle-scale", "1");
    document.documentElement.style.setProperty("--confirm-reticle-y", "0px");
    if (deps.failureSting) {
      deps.failureSting.style.opacity = "0";
    }
    deps.camera.position.x = 0;
    deps.camera.rotation.z = 0;
    deps.renderText();
    // A confirmed replay replaces the ending card with the opening scene. Keep
    // that opening visible rather than retaining the ending card's scroll
    // offset, which can leave the safe-job control clipped above the viewport.
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    deps.publishState();
  };

  // Harness-only: restore state from a snapshot produced by getSnapshot(),
  // OR (no arg) fall back to resetSliceSave(). Restores the same fields
  // getSnapshot() exposes — scene, player, packet, npcs, save — via a
  // deep clone so the caller's snapshot is not aliased into live state.
  // Runtime-only concerns (audio, transient interaction feedback) are
  // intentionally left as-is; they aren't part of the story-state contract.
  const reset = (snapshot) => {
    if (!snapshot || typeof snapshot !== "object") {
      deps.resetSliceSave();
      return;
    }
    deps.ioSecondPacketResponseLine = null;
    deps.ioSecondPacketPointerChoiceId = null;
    const restored = deps.clone(snapshot);
    if (restored.scene && typeof restored.scene.beat === "string") {
      deps.state.scene.beat = restored.scene.beat;
    }
    if (restored.story && typeof restored.story === "object") {
      deps.state.story.currentNpcId = restored.story.currentNpcId ?? null;
      deps.state.story.memoryBeat = restored.story.memoryBeat ?? null;
    }
    if (restored.player && typeof restored.player === "object") {
      deps.state.player = { ...deps.state.player, ...restored.player };
    }
    if (restored.packet && typeof restored.packet === "object") {
      deps.state.packet = { ...deps.state.packet, ...restored.packet };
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
        : (deps.state.player?.secondPacketHandoffAccepted ? "red-tag" : "blue-packet");
      deps.state.delivery = {
        id: restoredDeliveryIdInline,
        outcome: restored.delivery.outcome || "unknown",
      };
      if (restoredDeliveryIdInline === "red-tag" && deps.packetButton) {
        deps.packetButton.textContent = "Red tag — Saint Orra · Keep the seal";
        deps.packetButton.dataset.packetJob = "red-tag";
      }
    }
    if (restored.npcs && restored.npcs.io) {
      deps.state.npcs.io.memory = Array.isArray(restored.npcs.io.memory)
        ? deps.clone(restored.npcs.io.memory)
        : [];
      deps.state.npcs.io.lastLine = restored.npcs.io.lastLine ?? null;
      deps.state.npcs.io.lastLineMemoryRefs = Array.isArray(restored.npcs.io.lastLineMemoryRefs)
        ? deps.clone(restored.npcs.io.lastLineMemoryRefs)
        : [];
    }
    if (restored.npcs && restored.npcs.orra) {
      deps.state.npcs.orra.memory = deps.coerceOrraRecognitionMemory(restored.npcs.orra.memory);
      // Fall back to deriving lastLine/lastLineId from the restored
      // memory if the persisted payload predates them (or the payload
      // was hand-shaped by a test) — the memory is the source of truth
      // for which line Orra should speak, per the pure-logic contract.
      // publishState no longer re-derives per frame (see its comment),
      // so a fallback that lands on first-contact when memory would
      // pick recognition would strand the surface out of sync.
      const orraLineFromRestored = deps.selectOrraRecognitionLine(deps.state.npcs.orra.memory);
      deps.state.npcs.orra.lastLineId = typeof restored.npcs.orra.lastLineId === "string"
        ? restored.npcs.orra.lastLineId
        : orraLineFromRestored.lineId;
      deps.state.npcs.orra.lastLine = typeof restored.npcs.orra.lastLine === "string"
        ? restored.npcs.orra.lastLine
        : deps.lineCopyForOrraLineId(orraLineFromRestored.lineId);
      // #1173 done-gate: keep lastLineMemoryRefs in lockstep with lastLineId so
      // the served page exposes Orra's citation on restore just like on mint.
      deps.state.npcs.orra.lastLineMemoryRefs = Array.isArray(restored.npcs.orra.lastLineMemoryRefs)
        ? restored.npcs.orra.lastLineMemoryRefs.filter((entry) => typeof entry === "string")
        : (deps.state.npcs.orra.lastLineId === deps.ORRA_FIRST_CONTACT_LINE_ID
            ? []
            : [deps.state.npcs.orra.lastLineId]);
    }
    if (restored.save && typeof restored.save === "object") {
      deps.state.save = { ...deps.emptySave(), ...restored.save };
    }
    deps.markStateDirty();
    deps.renderText();
    deps.publishState();
  };

  return { forceSave, reloadFromSave, resetSliceSave, reset };
};
