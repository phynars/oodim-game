// AFTERSIGN initial runtime state, kept apart from main.js composition wiring
// so boot state is reusable. Deps arrive as one named object (#3687).

export function createInitialState(stored, {
  bootstrapPlayerId,
  restoreFlagshipBeat,
  NIKO_SHORTCUT_CHOICES,
  isFirstDoorStep,
  EPISODE_TWO_JOBS,
  orraMemoryFromStored,
  orraLineFromStored,
  lineCopyForOrraLineId,
  ORRA_FIRST_CONTACT_LINE_ID,
  selectBootIoMemory,
  durableIoMemory,
  selectIoReturnGreeting,
  coerceLastSeenBucket,
  emptySave,
  MOVEMENT,
  MOBILE_MOVE_PAD,
  CONFIRM_FEEDBACK,
  MEMORY_RECOGNITION_FEEDBACK,
  FAILURE_FEEDBACK,
  packetIntent,
}) {
return {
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
    unaddressedChildCallAnswer:
      stored?.story?.unaddressedChildCallAnswer === "follow"
      || stored?.story?.unaddressedChildCallAnswer === "decline"
        ? stored.story.unaddressedChildCallAnswer
        : null,
    episodeTwoActTwoContinued: stored?.story?.episodeTwoActTwoContinued === true,
    // #3587 — the saved step past the first door (whitelisted ids only).
    episodeTwoFirstDoorStep: isFirstDoorStep(stored?.story?.episodeTwoFirstDoorStep)
      ? stored.story.episodeTwoFirstDoorStep
      : null,
    episodeTwoActThreeEntered:
      ["read-name", "pocket-unread"].includes(stored?.story?.episodeTwoFirstDoorStep)
      && stored?.story?.episodeTwoActThreeEntered === true,
    episodeTwoLetterDeliveredSceneId: (() => {
      const step = stored?.story?.episodeTwoFirstDoorStep;
      const sceneId = stored?.story?.episodeTwoLetterDeliveredSceneId;
      const expected = step === "read-name"
        ? "episode-two-act-three-read-name-delivery"
        : step === "pocket-unread" ? "episode-two-act-three-pocket-unread-delivery" : null;
      return stored?.story?.episodeTwoActThreeEntered === true && sceneId === expected ? sceneId : null;
    })(),
    // #3705 — the Follow/Decline answer only stands once the letter is delivered.
    episodeTwoActThreeChildChoice:
      typeof stored?.story?.episodeTwoLetterDeliveredSceneId === "string"
      && ["follow", "decline"].includes(stored?.story?.episodeTwoActThreeChildChoice)
        ? stored.story.episodeTwoActThreeChildChoice
        : null,
    episodeThreeSceneId: (() => {
      const choice = stored?.story?.episodeTwoActThreeChildChoice;
      const step = stored?.story?.episodeTwoFirstDoorStep;
      const sceneId = stored?.story?.episodeThreeSceneId;
      const expected = step === "read-name"
        ? choice === "follow" ? "episode-three-follow-lamp" : choice === "decline" ? "episode-three-decline-return-desk" : null
        : step === "pocket-unread"
          ? choice === "follow" ? "episode-three-follow-sealed-letter-rack" : choice === "decline" ? "episode-three-decline-quiet-corridor-desk" : null
          : null;
      return sceneId === expected ? sceneId : null;
    })(),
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
}
