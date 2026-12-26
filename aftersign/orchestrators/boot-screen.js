// AFTERSIGN boot / start-screen orchestrator (#3686, decomposed from #3683).
//
// Three boot-surface functions moved from `aftersign/main.js`:
//   - dismissStartScreen: hides the start card and un-gates the HUD.
//   - armReturningSessionBootLine: arms Io's returning-session boot line
//     for a restored delivered save (#957 contract).
//   - clearResetConfirmation: disarms the two-tap "Start fresh" reset.
// Bodies are unchanged except that writes to main.js's module `let`s
// (ioReturningBootLine/Beat, resetConfirmationPending/Timeout) go through
// setters; main.js keeps owning those bindings because other code reads
// them. `deps` is read lazily (main.js passes getters), so collaborators
// declared after the factory resolve when a function is called.

export function createBootScreenOrchestrator(deps) {
  const dismissStartScreen = () => {
    const { startScreen, startGatedSurfaces } = deps;
    startScreen.hidden = true;
    startGatedSurfaces.forEach((surface) => surface.removeAttribute("data-start-gated"));
  };

  const armReturningSessionBootLine = (delivered) => {
    const {
      state,
      SECOND_ACTION,
      secondActionFromMemory,
      chooseIoReturningSessionLine,
      setIoReturningBootLine,
      setIoReturningBootBeat,
    } = deps;
    setIoReturningBootLine(null);
    setIoReturningBootBeat(null);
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
    setIoReturningBootLine(outcomeFact
      ? chooseIoReturningSessionLine({
          packetOutcome: outcomeFact.object,
          routeAttention: bootRouteAttention,
        })
      : chooseIoReturningSessionLine({}));
    setIoReturningBootBeat(state.scene.beat);
  };

  const clearResetConfirmation = () => {
    const {
      resetButton,
      cancelResetButton,
      resetWarning,
      setResetConfirmationPending,
      getResetConfirmationTimeout,
      setResetConfirmationTimeout,
    } = deps;
    setResetConfirmationPending(false);
    if (getResetConfirmationTimeout() !== null) {
      window.clearTimeout(getResetConfirmationTimeout());
      setResetConfirmationTimeout(null);
    }
    resetButton.textContent = "Start fresh";
    resetButton.removeAttribute("data-reset-confirmation");
    cancelResetButton.hidden = true;
    if (resetWarning) resetWarning.hidden = true;
  };

  return { dismissStartScreen, armReturningSessionBootLine, clearResetConfirmation };
}
