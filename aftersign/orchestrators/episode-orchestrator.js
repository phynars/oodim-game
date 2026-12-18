// Episode transitions and ending-card currency checks, moved verbatim from
// main.js (#3541). Dependencies are injected; renderText is passed as a
// late-bound callback because main.js defines it after this factory runs.
export const createEpisodeOrchestrator = ({ state, markStateDirty, persistAuthoritative, renderText, publishState, actTwoOpeningBeats, document, packetButton, routeChoice }) => {
  const beginEpisodeTwo = async () => {
    // The Night Post may only continue a recorded Unlit Door decision; it
    // never synthesizes a choice for the player.
    if (!state.story.doorChoice) return;
    state.story.episodeTwoNightPost = true;
    markStateDirty();
    await persistAuthoritative({ dirty: true });
    renderText();
    publishState();
  };

  // PR #2909 F1: renderText() runs every frame, so lineForBeat() must not
  // rebuild an Act II card that already matches durable state — replacing it
  // each frame detached #beginEpisodeTwo before a tap could land.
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
    // #3488 AC-1 — the opening renders only after its beat is persisted.
    // persistAuthoritative builds its payload synchronously before its first
    // await, so the opening beat is set just long enough to be captured in that
    // payload. While the write is in flight (and if it fails, when the failure
    // notice re-renders) the page stays on the Act I ending card, so the player
    // can retry instead of seeing an opening a reload would take away.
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

  // Story-advancing controls the terminal ending hides (#2568). The three
  // .controls buttons are looked up by id because main.js has no module-level
  // handles for them; the ending must not leave "Deliver next packet" live.
  const endingHideableControls = () =>
    [
      packetButton,
      routeChoice,
      document.getElementById("deliverButton"),
      document.getElementById("acknowledgeRouteButton"),
      document.getElementById("skipRouteButton"),
    ].filter(Boolean);

  return { beginEpisodeTwo, maudEndingCardIsCurrent, orraEndingCardIsCurrent, advanceToActTwoOpening, endingHideableControls };
};
