export const createEpisodeOrchestrator = ({ state, markStateDirty, persistAuthoritative, renderText, publishState, actTwoOpeningBeats, document, packetButton, routeChoice }) => {
  const beginEpisodeTwo = async () => {
    if (!state.story.doorChoice) return;
    state.story.episodeTwoNightPost = true;
    markStateDirty();
    await persistAuthoritative({ dirty: true });
    renderText();
    publishState();
  };

  const maudEndingCardIsCurrent = (doc) => {
    const host = doc.getElementById("episodeOneEnding");
    if (!host || typeof host.querySelector !== "function") return false;
    const card = host.querySelector(`[data-ending-id="${state.story.maudBellArchiveEndingId}"]`);
    if (!card) return false;
    const doorOpen = state.story.maudBellArchiveDoorOpen === true;
    if ((card.getAttribute("data-unlit-door-open") === "true") !== doorOpen) return false;
    if ((card.getAttribute("data-door-choice") ?? null) !== (state.story.doorChoice ?? null)) return false;
    const wantsBegin = Boolean(state.story.doorChoice);
    return Boolean(card.querySelector("#beginEpisodeTwo")) === wantsBegin;
  };

  const orraEndingCardIsCurrent = (doc) => {
    const replay = doc.getElementById("replayEpisodeOne");
    return Boolean(replay && doc.getElementById("episodeOneEnding")?.contains(replay));
  };

  const advanceToActTwoOpening = async () => {
    const nextBeat = actTwoOpeningBeats[state.story.nikoShortcutAnswer];
    if (!nextBeat) return;
    const previousBeat = state.scene.beat;
    state.scene.beat = nextBeat;
    const pendingSave = persistAuthoritative({ dirty: true });
    state.scene.beat = previousBeat;
    const persisted = await pendingSave;
    if (persisted && state.scene.beat === previousBeat) {
      state.scene.beat = nextBeat;
      markStateDirty();
    }
    renderText();
    publishState();
  };

  const endingHideableControls = () => [
    packetButton,
    routeChoice,
    document.getElementById("deliverButton"),
    document.getElementById("acknowledgeRouteButton"),
    document.getElementById("skipRouteButton"),
  ].filter(Boolean);

  return { beginEpisodeTwo, maudEndingCardIsCurrent, orraEndingCardIsCurrent, advanceToActTwoOpening, endingHideableControls };
};
