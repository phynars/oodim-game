// Owns Io line selection and synchronization extracted from main.js (#3569).
// Main-module bindings are injected through deps getters/setters so the composition root
// retains its initialization order while this orchestrator reads live runtime state.
export const createLineOrchestrator = (deps) => {
  // All Act II controls use this optimistic authoritative-save lifecycle so a
  // rejected save returns the visible branch to its prior durable state.
  const persistActTwoTransition = async ({ snapshot, mutate, restore, isCurrent }) => {
    const previous = snapshot();
    mutate();
    deps.markStateDirty();
    const persisted = await deps.persistAuthoritative({ dirty: true });
    if (!persisted && isCurrent()) {
      restore(previous);
      deps.markStateDirty();
    }
    deps.renderText();
    deps.publishState();
  };

  const lineForBeat = () => {
  const episodeTwoActOne = deps.resolveEpisodeTwoActOneOrchestration({
    beat: deps.state.scene.beat,
    story: deps.state.story,
    delivery: deps.state.delivery,
  });
  const dialogueBranch = deps.selectDialogueBranch({
    episodeTwoActOne,
    story: deps.state.story,
  });
  // #3032 — Act II beat gate runs BEFORE the episodeTwoActOneEnded gate so a
  // reload that restores an Act II beat renders the opening, not the Act I
  // ending card (which still has `episodeTwoActOneEnded === true` beneath it).
  if (dialogueBranch.kind === "act-two-opening") {
    if (typeof deps.document !== "undefined") {
      deps.renderEpisodeTwoActOneOrchestration({
        doc: deps.document,
        ending: episodeTwoActOne.ending,
        actTwoOpening: episodeTwoActOne.actTwoOpening,
        onUnaddressedChildAnswer: async (answerId) => {
          if (deps.state.story.unaddressedChildAnswer) return;
          await persistActTwoTransition({
            snapshot: () => deps.state.story.unaddressedChildAnswer,
            mutate: () => { deps.state.story.unaddressedChildAnswer = answerId; },
            restore: (previous) => { deps.state.story.unaddressedChildAnswer = previous; },
            isCurrent: () => deps.state.story.unaddressedChildAnswer === answerId,
          });
        },
        onUnaddressedChildCallAnswer: async (answerId) => {
          if (deps.state.story.unaddressedChildCallAnswer || !["follow", "decline"].includes(answerId)) return;
          await persistActTwoTransition({
            snapshot: () => deps.state.story.unaddressedChildCallAnswer,
            mutate: () => { deps.state.story.unaddressedChildCallAnswer = answerId; },
            restore: (previous) => { deps.state.story.unaddressedChildCallAnswer = previous; },
            isCurrent: () => deps.state.story.unaddressedChildCallAnswer === answerId,
          });
        },
        onReplayActTwo: async () => {
          await persistActTwoTransition({
            snapshot: () => ({
              unaddressedChildAnswer: deps.state.story.unaddressedChildAnswer,
              unaddressedChildCallAnswer: deps.state.story.unaddressedChildCallAnswer,
              episodeTwoActTwoContinued: deps.state.story.episodeTwoActTwoContinued,
              episodeTwoFirstDoorStep: deps.state.story.episodeTwoFirstDoorStep,
              episodeTwoActThreeEntered: deps.state.story.episodeTwoActThreeEntered,
              episodeTwoLetterDeliveredSceneId: deps.state.story.episodeTwoLetterDeliveredSceneId,
              episodeTwoActThreeChildChoice: deps.state.story.episodeTwoActThreeChildChoice ?? null,
            }),
            mutate: () => {
              deps.state.story.unaddressedChildAnswer = null;
              deps.state.story.unaddressedChildCallAnswer = null;
              deps.state.story.episodeTwoActTwoContinued = false;
              deps.state.story.episodeTwoFirstDoorStep = null;
              deps.state.story.episodeTwoActThreeEntered = false;
              deps.state.story.episodeTwoLetterDeliveredSceneId = null;
              deps.state.story.episodeTwoActThreeChildChoice = null;
            },
            restore: (previous) => {
              deps.state.story.unaddressedChildAnswer = previous.unaddressedChildAnswer;
              deps.state.story.unaddressedChildCallAnswer = previous.unaddressedChildCallAnswer;
              deps.state.story.episodeTwoActTwoContinued = previous.episodeTwoActTwoContinued;
              deps.state.story.episodeTwoFirstDoorStep = previous.episodeTwoFirstDoorStep;
              deps.state.story.episodeTwoActThreeEntered = previous.episodeTwoActThreeEntered;
              deps.state.story.episodeTwoLetterDeliveredSceneId = previous.episodeTwoLetterDeliveredSceneId;
              deps.state.story.episodeTwoActThreeChildChoice = previous.episodeTwoActThreeChildChoice;
            },
            isCurrent: () =>
              deps.state.story.unaddressedChildAnswer === null
              && deps.state.story.episodeTwoActTwoContinued === false
              && deps.state.story.episodeTwoFirstDoorStep === null
              && deps.state.story.episodeTwoActThreeEntered === false
              && deps.state.story.episodeTwoLetterDeliveredSceneId === null
              && (deps.state.story.episodeTwoActThreeChildChoice ?? null) === null,
          });
        },
        // #3587 — step through the first door, then choose what to do with
        // the letter there. Each step is saved authoritatively and rolled
        // back if the save rejects, so the control stays retryable.
        onFirstDoorStep: async (step) => {
          if (!deps.isFirstDoorStep(step)) return;
          const previous = deps.state.story.episodeTwoFirstDoorStep ?? null;
          if (step === "through" ? previous !== null : previous !== "through") return;
          await persistActTwoTransition({
            snapshot: () => previous,
            mutate: () => { deps.state.story.episodeTwoFirstDoorStep = step; },
            restore: (prior) => { deps.state.story.episodeTwoFirstDoorStep = prior; },
            isCurrent: () => deps.state.story.episodeTwoFirstDoorStep === step,
          });
        },
        onEnterActThree: async () => {
          const step = deps.state.story.episodeTwoFirstDoorStep;
          if (!["read-name", "pocket-unread"].includes(step) || deps.state.story.episodeTwoActThreeEntered) return;
          await persistActTwoTransition({
            snapshot: () => deps.state.story.episodeTwoActThreeEntered,
            mutate: () => { deps.state.story.episodeTwoActThreeEntered = true; },
            restore: (previous) => { deps.state.story.episodeTwoActThreeEntered = previous; },
            isCurrent: () => deps.state.story.episodeTwoActThreeEntered === true,
          });
        },
        onDeliverLetter: async (sceneId) => {
          const step = deps.state.story.episodeTwoFirstDoorStep;
          const expectedSceneId = step === "read-name"
            ? "episode-two-act-three-read-name-delivery"
            : step === "pocket-unread" ? "episode-two-act-three-pocket-unread-delivery" : null;
          if (!deps.state.story.episodeTwoActThreeEntered || sceneId !== expectedSceneId) return;
          await persistActTwoTransition({
            snapshot: () => deps.state.story.episodeTwoLetterDeliveredSceneId ?? null,
            mutate: () => { deps.state.story.episodeTwoLetterDeliveredSceneId = sceneId; },
            restore: (previous) => { deps.state.story.episodeTwoLetterDeliveredSceneId = previous; },
            isCurrent: () => deps.state.story.episodeTwoLetterDeliveredSceneId === sceneId,
          });
        },
        onEnterEpisodeThree: async (sceneId) => {
          const choice = deps.state.story.episodeTwoActThreeChildChoice;
          const step = deps.state.story.episodeTwoFirstDoorStep;
          const expected = step === "read-name"
            ? choice === "follow" ? "episode-three-follow-lamp" : choice === "decline" ? "episode-three-decline-return-desk" : null
            : step === "pocket-unread"
              ? choice === "follow" ? "episode-three-follow-sealed-letter-rack" : choice === "decline" ? "episode-three-decline-quiet-corridor-desk" : null
              : null;
          if (!deps.state.story.episodeTwoLetterDeliveredSceneId || sceneId !== expected) return;
          await persistActTwoTransition({
            snapshot: () => deps.state.story.episodeThreeSceneId ?? null,
            mutate: () => { deps.state.story.episodeThreeSceneId = sceneId; },
            restore: (previous) => { deps.state.story.episodeThreeSceneId = previous; },
            isCurrent: () => deps.state.story.episodeThreeSceneId === sceneId,
          });
        },
        // PR #3815 F2: the Episode 3 terminal beat's "Start a fresh delivery"
        // clears the run like a confirmed Start fresh and saves it, so a
        // reload of the same slot opens the fresh run, not Episode 3.
        onFreshStart: async () => {
          await deps.resetSliceSave({ coldRecognition: true });
          await deps.forceSave();
        },
        // #3705 — Follow / Decline the Unaddressed Child after delivery.
        onActThreeChildChoice: async (choiceId) => {
          if (
            !deps.state.story.episodeTwoLetterDeliveredSceneId
            || deps.state.story.episodeTwoActThreeChildChoice
            || !["follow", "decline"].includes(choiceId)
          ) return;
          await persistActTwoTransition({
            snapshot: () => deps.state.story.episodeTwoActThreeChildChoice ?? null,
            mutate: () => { deps.state.story.episodeTwoActThreeChildChoice = choiceId; },
            restore: (previous) => { deps.state.story.episodeTwoActThreeChildChoice = previous; },
            isCurrent: () => deps.state.story.episodeTwoActThreeChildChoice === choiceId,
          });
        },
        onContinueBeyondActTwo: async () => {
          if (deps.state.story.episodeTwoActTwoContinued) return;
          await persistActTwoTransition({
            snapshot: () => deps.state.story.episodeTwoActTwoContinued,
            mutate: () => { deps.state.story.episodeTwoActTwoContinued = true; },
            restore: (previous) => { deps.state.story.episodeTwoActTwoContinued = previous; },
            isCurrent: () => deps.state.story.episodeTwoActTwoContinued === true,
          });
        },
      });
      deps.scrollDialogueToNewestSection(deps.document.getElementById("episodeOneEnding"));
    }
    deps.state.npcs.io.lastLine = "";
    return "";
  }
  if (dialogueBranch.kind === "act-one-ending") {
    if (typeof deps.document !== "undefined") {
      deps.renderEpisodeTwoActOneOrchestration({
        doc: deps.document,
        ending: episodeTwoActOne.ending,
        onContinueToActTwo: () => deps.advanceToActTwoOpening(),
      });
      deps.scrollDialogueToNewestSection(deps.document.getElementById("episodeOneEnding"));
    }
    deps.state.npcs.io.lastLine = "";
    return "";
  }
  const nightPostLine = deps.runNightPostBeat({
    document: typeof deps.document !== "undefined" ? deps.document : undefined,
    state: deps.state,
    renderNightPost: deps.renderNightPost,
    nightPostDoorLabels: deps.NIGHT_POST_DOOR_LABELS,
    job: episodeTwoActOne.job,
    markStateDirty: deps.markStateDirty,
    persistAuthoritative: deps.persistAuthoritative,
    renderText: deps.renderText,
    publishState: deps.publishState,
    scrollDialogueToNewestSection: deps.scrollDialogueToNewestSection,
  });
  if (nightPostLine !== null) return nightPostLine;
  if (deps.state.player.orraPaybackAction === "leave-name-with-orra") {
    const resolvedEnding = deps.resolveEpisodeOneEnding({
      packetSealed: deps.firstPacketSealedForIoFinal() ?? deps.state.packet.sealed,
      redTagCarried: deps.state.player.redTagAccepted === true,
      vigilAction: deps.latestOrraRecognitionMemory(deps.state.npcs.orra.memory)?.action,
    });
    if (typeof deps.document !== "undefined" && !deps.orraEndingCardIsCurrent(deps.document)) {
      // PR #3467 F1: `reset` is the snapshot-restore harness fn; as a click
      // handler it receives a MouseEvent and takes the restore path, so
      // Replay must call resetSliceSave() directly. #3491: Replay keeps the
      // player's music choice.
      deps.document.getElementById("saintOrraReturnNeed")?.remove();
      deps.renderEpisodeOneEnding(deps.document, resolvedEnding, {
        onReplayEpisodeOne: () => deps.resetSliceSave({ keepMusic: true }),
        terminal: {
          title: "End of Episode 1",
          line: "The Bell Archive path is closed on this run. Replay Episode 1 to carry the name there.",
        },
      });
      deps.scrollDialogueToNewestSection(deps.document.getElementById("episodeOneEnding"));
    }
    deps.publishEpisodeOneEndingToWindowGame(typeof deps.window !== "undefined" ? deps.window : undefined, resolvedEnding);
    deps.state.npcs.io.lastLine = "";
    return "";
  }
  // Ending cards remain DOM-owned composition concerns.
  if (dialogueBranch.kind === "maud-ending") {
    if (
      typeof deps.document !== "undefined"
      && !deps.hasLiveMaudChoices(deps.document)
      && !deps.maudEndingCardIsCurrent(deps.document)
    ) {
      deps.renderMaudBellArchive(deps.document, {
        storedName: deps.state.player.name,
        endingId: deps.state.story.maudBellArchiveEndingId,
        endingName: deps.state.story.maudBellArchiveName,
        doorOpen: deps.state.story.maudBellArchiveDoorOpen === true,
        doorChoice: deps.state.story.doorChoice,
        ioFinalDialogue: deps.resolveIoFinalDialogue({
          packetSealed: deps.firstPacketSealedForIoFinal(),
          doorChoice: deps.state.story.doorChoice,
          bellArchiveName: deps.state.story.maudBellArchiveName,
          bellArchiveEndingId: deps.state.story.maudBellArchiveEndingId,
        }),
        onOpenDoor: () => { void deps.choose("open-unlit-door"); },
        onChooseDoor: (choiceId) => { void deps.choose(choiceId); },
        onBeginEpisodeTwo: deps.state.story.doorChoice ? deps.beginEpisodeTwo : undefined,
      });
    }
    deps.state.npcs.io.lastLine = "";
    return "";
  }
  if (dialogueBranch.kind === "episode-one-ending") {
    // The ending names the blue packet: read its recorded seal, not the
    // live packet (accepting the red tag resets that to sealed).
    const resolvedEnding = deps.resolveEpisodeOneEnding({
      packetSealed: deps.firstPacketSealedForIoFinal() ?? deps.state.packet.sealed,
      redTagCarried: deps.state.player.redTagAccepted === true,
      vigilAction: deps.latestOrraRecognitionMemory(deps.state.npcs.orra.memory)?.action,
    });
    if (typeof deps.document !== "undefined" && !deps.hasLiveMaudChoices(deps.document)) {
      deps.renderEpisodeOneEnding(deps.document, resolvedEnding);
      // The ending is appended beneath the completed Act I dialogue. Pin its
      // bottom into the bounded HUD panel so phone players can read the whole
      // card without manually swiping.
      deps.scrollDialogueToNewestSection(deps.document.getElementById("episodeOneEnding"));
      deps.renderSaintOrraEndingRecall();
    }
    deps.publishEpisodeOneEndingToWindowGame(typeof deps.window !== "undefined" ? deps.window : undefined, resolvedEnding);
    deps.state.npcs.io.lastLine = "";
    return "";
  }
  return deps.resolveIoDialogue({
    beat: deps.state.scene.beat,
    packet: deps.state.packet,
    player: deps.state.player,
    npcs: deps.state.npcs,
    deliveryId: deps.state.delivery.id,
    redTagAccepted: deps.state.player.redTagAccepted === true,
    firstPacketInteracted: deps.state.story.firstPacketInteracted === true,
    returningBootLine: deps.ioReturningBootLine,
    returningBootBeat: deps.ioReturningBootBeat,
    secondPacketResponseLine: deps.ioSecondPacketResponseLine,
    breakMode: deps.breakMode,
    defaultOfferLine: deps.IO_DEFAULT_OFFER_LINE,
    // #3513: the red tag is a new job. A route run on the blue packet
    // must not be narrated as the red tag's route; with no route tapped on
    // this job, fall back to the red tag's own delivery-complete line.
    routeOutcomeLine: (routeRisk, lastAction) =>
      deps.state.delivery.id === "red-tag"
      && deps.state.player.routeRiskDeliveryId !== "red-tag"
        ? null
        : deps.aftersignRouteOutcomeLine(routeRisk, lastAction, deps.state.delivery.id),
    deliveryCompleteLine: deps.aftersignDeliveryCompleteLine,
    continueBeats: deps.buildIoContinueBeats,
    memoryResponseLines: deps.ioMemoryResponseLinesFor,
    memoryRecallLine: (remembers) => deps.findAftersignNpcMemoryRecallLine({ npcId: "io", remembers })?.line ?? null,
    nextJobPrompt: deps.servedIoDialogue.nextJobPrompt,
    secondPacketAcknowledgement: deps.servedIoDialogue.secondPacketAcknowledgement,
    recognitionDialogue: deps.selectIoRecognitionDialogue,
    // A completed blue-seal decision is authoritative even if an older save
    // lacks its Io-memory fact. Never fall back to the pre-decision offer
    // reminder after that decision. "Decision made" = a delivery is on
    // record, or the courier already answered Io at the return (the
    // io-next-job → deliver-packet loop resets packet.delivered, but
    // returnReason survives). A fresh slot has neither, so it keeps the
    // default first offer.
    offerLine: (memory, offers, returnReason) => deps.resolveIoRoundOfferLine({
      memory,
      offers,
      returnReason,
      packetDelivered: deps.state.packet.delivered,
      packetSealed: deps.state.packet.sealed,
    }),
    jobOffers: deps.selectIoJobOffers,
    offersMemory: deps.offeredJobsMemoryFromIoMemory,
    redTagReturnAcknowledgement: deps.servedIoDialogue.redTagReturnAcknowledgement,
  });
};

  const syncIoLine = () => {
  // At the recognition beat, line / memoryRefs / feelCue are all
  // minted from the SAME snippet the dialogue module selected — one
  // source of truth per tier. Deep-recall (both delivery-outcome AND
  // route-attention remembered) carries two refs; returning carries
  // one; first-meeting carries zero. Only at this beat does a feelCue
  // exist; off-beat it's null and the CSS envelope zeroes out.
  let nextMemoryRefs = [];
  let nextFeelCue = null;
  let nextLine;
  if (deps.state.story.maudBellArchiveEndingId) {
    // PR #2660 F1: Maud's choice is made (and saved) ON the
    // io-return-recognition beat, so a restored slot never reaches the
    // `else` branch below. Check the durable Act II result first so a
    // fresh context renders the saved card instead of the recognition
    // line + Maud's choice controls.
    nextLine = lineForBeat();
  } else if (deps.state.scene.beat === "io-return-recognition") {
    const rememberedSealed = deps.state.packet.sealed;
    const speakAsSealed = deps.breakMode === "wrong-io-line" ? !rememberedSealed : rememberedSealed;
    // The reset marker is persisted with the replay. Keep the first replay
    // recognition cold across a reload until the player deliberately answers Io.
    const freshStartRecognition = deps.state.story.freshStartRecognition === true;
    const selected = deps.selectIoRecognitionDialogue({
      playerId: deps.state.player.id,
      packetSealed: !freshStartRecognition && deps.state.story.firstPacketInteracted === true
        ? speakAsSealed
        : null,
      memory: !freshStartRecognition && deps.state.story.firstPacketInteracted === true
        ? deps.state.npcs.io.memory
        : [],
    });
    // Red-tag return keeps its OWN recognition line — do NOT append the
    // red-tag suffix to `selected.line`, because `selected.line` is a
    // sealed/opened BLUE-ROUTE snippet from `RETURNING_LINES` /
    // `DEEP_RECALL_LINES` (ioRecognitionDialogue.ts) and leaks "blue
    // seal" / "blue route" / "broken seal" into `#line` on round-two.
    // That's the exact bite reviewer AI007 flagged on PR #2205 iter-3:
    // #line read `"I remember you: blue seal, unbroken… Red tag
    // delivered to Saint Orra."` on the red-tag return beat.
    //
    // Single-source with `lineForBeat()`'s `io-return-recognition`
    // red-tag branch above — both writers emit the SAME string, so
    // whichever one lands on `#line` first (via `renderText()` reading
    // `lineForBeat()` directly, or via the `state.npcs.io.lastLine`
    // path syncIoLine feeds into) the beat reads identically. This
    // closes the AI008 two-writers-one-assertion race.
    nextLine = deps.state.delivery.id === "red-tag" && deps.state.player.redTagAccepted === true
      ? deps.servedIoDialogue.redTagReturnAcknowledgement(deps.state.player.selectedJobOfferId)
      : selected.line;
    // #3447: the last-seen greeting variation renders in its own sibling
    // (`#ioReturnGreetingLine`, see renderText) so `#line` keeps the
    // packet-outcome acknowledgment verbatim as the primary fact.
    nextMemoryRefs = [...selected.memoryRefs];
    nextFeelCue = { ...selected.feelCue };
    // Return-tone feel — REAL call site (PR #1205 re-review). The
    // `applyReturnToneFeel` window seam defined below is now
    // ACTUALLY INVOKED every time the render path hits the
    // recognition beat, not just re-exported for the harness. The
    // posture is a pure projection of durable state already known
    // at this point:
    //   • !sealed              → "evasive" (curiosity got the packet
    //                            opened — a return that ducks the
    //                            question)
    //   • sealed + listened    → "kind"    (delivered clean AND
    //                            acknowledged the route — soft press)
    //   • sealed + skipped     → "blunt"   (clean handoff, no
    //                            acknowledgement — defiant press)
    // Same three-value axis as `AftersignReturnReason` (see
    // ioVoiceContract.ts + returnToneChoiceFeel.ts), so voice and
    // feel share one token. Firing the same `window.__game`
    // property the harness / e2e drive means the shipped page and
    // the tests can't disagree about what "kind" means on the DOM
    // surface — the seam is proved runnable, not just defined.
    // PR #3395: the return-tone feel is owned by the route-button render
    // (see `syncReturnToneSurfaces`), which stamps only the visible button
    // for the player's committed reason and clears every other shared
    // button, so a relabelled control never keeps it.
  } else {
    nextLine = lineForBeat();
  }
  if (
    deps.state.npcs.io.lastLine !== nextLine
    || deps.state.npcs.io.lastLineMemoryRefs.length !== nextMemoryRefs.length
    || deps.state.npcs.io.lastLineMemoryRefs.some((ref, index) => ref !== nextMemoryRefs[index])
    || !deps.feelCueEqual(deps.state.interaction.recognitionSnippetFeelCue, nextFeelCue)
  ) {
    deps.state.npcs.io.lastLine = nextLine;
    deps.state.npcs.io.lastLineMemoryRefs = nextMemoryRefs;
    deps.state.interaction.recognitionSnippetFeelCue = nextFeelCue;
    deps.applyIoRecognitionFeelCueVars(nextFeelCue);
    if (nextFeelCue) {
      deps.playRecognitionFeedback(deps.line, { reducedMotion: deps.prefersReducedMotion() });
    }
    deps.markStateDirty();
  }
};

  return { lineForBeat, syncIoLine };
};
