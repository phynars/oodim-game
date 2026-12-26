// Boot/start-screen behavior extracted from main.js. Dependencies are live
// getters/setters because main.js initializes some values after this factory.
export const createBootScreenOrchestrator = (deps) => {
  const dismissStartScreen = () => {
    deps.startScreen.hidden = true;
    deps.startGatedSurfaces.forEach((surface) => surface.removeAttribute("data-start-gated"));
  };

  // Recompute the returning-session boot override from the current state.
  const armReturningSessionBootLine = (delivered) => {
    deps.ioReturningBootLine = null;
    deps.ioReturningBootBeat = null;
    if (!delivered) return;
    if (
      deps.state.scene.beat === "io-return-recognition"
      || deps.state.scene.beat === "return-tone-choice"
      || deps.state.scene.beat === "io-next-job"
    ) return;
    const outcomeFact = deps.state.npcs.io.memory.find(
      (fact) => fact?.kind === "delivery-outcome",
    );
    const committedSecondAction = deps.state.player.secondAction;
    const rememberedSecondAction = deps.secondActionFromMemory(deps.state.npcs.io.memory);
    const bootRouteAttention =
      committedSecondAction === deps.secondAction.DONE
        ? "listened"
        : committedSecondAction === deps.secondAction.SKIPPED
          && rememberedSecondAction === deps.secondAction.SKIPPED
          ? "skipped"
          : undefined;
    deps.ioReturningBootLine = outcomeFact
      ? deps.chooseIoReturningSessionLine({
          packetOutcome: outcomeFact.object,
          routeAttention: bootRouteAttention,
        })
      : deps.chooseIoReturningSessionLine({});
    deps.ioReturningBootBeat = deps.state.scene.beat;
  };

  let resetConfirmationPending = false;
  let resetConfirmationTimeout = null;
  const clearResetConfirmation = () => {
    resetConfirmationPending = false;
    if (resetConfirmationTimeout !== null) {
      deps.window.clearTimeout(resetConfirmationTimeout);
      resetConfirmationTimeout = null;
    }
    deps.resetButton.textContent = "Start fresh";
    deps.resetButton.removeAttribute("data-reset-confirmation");
    deps.cancelResetButton.hidden = true;
    if (deps.resetWarning) deps.resetWarning.hidden = true;
  };
  const wireResetConfirmation = () => {
    deps.resetButton.addEventListener("click", () => {
      if (!resetConfirmationPending) {
        resetConfirmationPending = true;
        deps.resetButton.textContent = "Confirm start fresh";
        deps.resetButton.setAttribute("data-reset-confirmation", "pending");
        deps.cancelResetButton.hidden = false;
        if (deps.resetWarning) deps.resetWarning.hidden = false;
        resetConfirmationTimeout = deps.window.setTimeout(clearResetConfirmation, 10_000);
        return;
      }
      clearResetConfirmation();
      void deps.resetSliceSave({ coldRecognition: true });
    });
    deps.cancelResetButton.addEventListener("click", clearResetConfirmation);
  };

  return {
    dismissStartScreen,
    armReturningSessionBootLine,
    clearResetConfirmation,
    wireResetConfirmation,
  };
};
