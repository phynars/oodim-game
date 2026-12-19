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
            packetButton.textContent = copy === "idle"
              ? "Keep the seal"
              : "Red tag — Saint Orra · Keep the seal";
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
