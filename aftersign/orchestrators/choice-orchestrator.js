// Owns the served `choose(choiceId)` choice handler (moved verbatim from main.js, #3567).
// Every main.js binding it reads is injected through grouped interfaces: main.js passes
// getters (read at call time, so names declared later in main.js raise no
// TDZ error) and setters for the main.js `let` bindings choose writes.
// Interfaces are grouped by ownership. Access stays late-bound so main.js can
// safely construct this orchestrator before every binding has been initialized.
export const createChoiceOrchestrator = ({ state: bindings, choices, ui, persistence, episode }) => {
  const choose = async (choiceId) => {
  // `bindings` carries main.js `let` bindings (read and written through
  // getters/setters) plus the live game `state` object.
  const state = bindings.state;
  // Both ending cards are terminal. Maud's card deliberately leaves the
  // Unlit Door available, but no stale control from an earlier beat may
  // replace its recorded bell outcome after the name choice has committed.
  const hasCompletedEnding = Boolean(
    state.story.endingId || state.story.maudBellArchiveEndingId,
  );
  if (
    hasCompletedEnding
    && !(state.story.maudBellArchiveEndingId && choices.ACT_TWO_DOOR_CHOICE_IDS.has(choiceId))
    && !(state.story.endingId && choices.POST_ENDING_CHOICE_IDS.has(choiceId))
  ) {
    // A terminal ending can render while the last choice's pointer sequence is
    // still in flight. Restore the Act I terminal beat only; Act II's card is
    // rendered from its durable ending id on the recognition beat.
    if (state.story.endingId && state.scene.beat !== "episode-one-ending") {
      episode.setBeat("episode-one-ending");
      persistence.publishState();
    }
    return;
  }

  // Non-Orra choices still release the floor (prior behavior). Only the
  // Orra branches below GRANT it, so an Orra id rejected/handled by the
  // route controller can no longer grab the floor.
  if (choiceId !== "meet-orra" && choiceId !== "return-to-orra") {
    bindings.orraHasDialogueFloor = false;
  }
  if (choices.routeChoiceController.input.choose(choiceId)) return;

  if (choiceId === "deliver-packet") {
    if (state.scene.beat === "io-next-job") {
      bindings.ioSecondPacketResponseLine = null;
      state.packet = {
        delivered: false,
        route: null,
        sealed: true,
        deliveredAt: null,
      };
      // Io's armed handoff (or an explicit "Take the second packet" tap)
      // starts the red tag. #3292: a job offer tapped AFTER this, on the
      // packet-offered tray, swaps an unaccepted red tag for the chosen
      // errand's blue packet (see the job-offer tap handler).
      // #3605: ask-for-next-job disarms a red tag that was just delivered;
      // a durable redTagAccepted from that earlier job must not re-arm it.
      state.delivery = {
        id: state.delivery?.id !== "blue-packet"
          && (state.player.redTagAccepted === true
            || state.player.secondPacketHandoffAccepted)
          ? "red-tag"
          : "blue-packet",
        outcome: "unknown",
      };
      state.player.secondAction = null;
      ui.clearVisibleRouteSelections();
      if (ui.packetButton) {
        if (state.delivery.id === "red-tag") {
          ui.packetButton.textContent = "Red tag — Saint Orra · Keep the seal";
          ui.packetButton.dataset.packetJob = "red-tag";
        } else {
          ui.packetButton.textContent = "Blue packet";
          ui.packetButton.dataset.packetJob = "blue-packet";
        }
      }
      // #1395: the next-packet loop is a NEW packet-tap gesture, not a
      // route-choice re-run. `ask-for-next-job` → `io-next-job` →
      // `deliver-packet` here must re-enter at `packet-offered` (the
      // fresh packet-tap beat), NOT `packet-choice` (the post-tap
      // route-memory fork). Routing back into `packet-choice` skipped
      // the packet-tap surface — which is where the completed-set
      // job-offer UI has to land for a returning player. See
      // #1393 / #1395 for the full trace.
      episode.setBeat("packet-offered");
      persistence.markStateDirty();
      // #3404: after a long-way first delivery, Io's extra recall line makes
      // the round-two tray taller than a 390x844 phone, and Deliver packet
      // opened below the fold. Pin it into view as the tray reveals, the
      // same way a job-offer tap does; a no-op when the page already fits.
      ui.scrollDialogueToNewestSection(ui.deliverButton);
      // #2911 follow-up: persist the round-two `packet-offered` beat to
      // the authoritative store. Without this save the Worker keeps the
      // `io-next-job` park written by `ask-for-next-job`, so a hard
      // navigation that loses localStorage restores round one's park
      // instead of the round-two completed-branch tray. Covered by
      // aftersign/e2e/aftersign-round-two-packet-offered-worker-restore.spec.ts.
      await persistence.forceSave();
      persistence.publishState();
      return;
    }
    episode.deliverPacket("contract-input");
    return;
  }

  if (choiceId === "return-to-io") {
    await episode.advance();
    return;
  }

  if (choiceId === "acknowledge-kiosk" || choiceId === "skip-kiosk-acknowledge") {
    // #736 M2-E1: the SECOND deliberate kiosk action. Only valid at
    // the packet-choice beat — before deliver-packet mints the
    // route-attention fact. Recording it later would arrive AFTER
    // the fact is stamped and would lie about the fact's object.
    // The beat stays "packet-choice"; this is a durable player-input
    // flag, not a beat transition.
    if (state.scene.beat !== "packet-choice") {
      return;
    }
    const next = choiceId === "acknowledge-kiosk"
      ? choices.SECOND_ACTION.DONE
      : choices.SECOND_ACTION.SKIPPED;
    // Keep the commitment on the exact visible control the player touched.
    // `renderText()` intentionally leaves this selection state intact while
    // packet-choice remains active, so the response survives the next frame.
    const selectedRouteButton = choiceId === "acknowledge-kiosk"
      ? ui.acknowledgeRouteButton
      : ui.skipRouteButton;
    const unselectedRouteButton = choiceId === "acknowledge-kiosk"
      ? ui.skipRouteButton
      : ui.acknowledgeRouteButton;
    selectedRouteButton.setAttribute("aria-pressed", "true");
    selectedRouteButton.dataset.aftersignSelected = "true";
    selectedRouteButton.style.backgroundColor = "rgba(31, 91, 120, 0.92)";
    selectedRouteButton.style.borderColor = "rgba(173, 242, 255, 0.95)";
    unselectedRouteButton.setAttribute("aria-pressed", "false");
    delete unselectedRouteButton.dataset.aftersignSelected;
    unselectedRouteButton.style.backgroundColor = "";
    unselectedRouteButton.style.borderColor = "";
    if (state.player.secondAction !== next) {
      state.player.secondAction = next;
      persistence.markStateDirty();
      // #2225: re-run the label writer so the tapped button's text
      // flips to its past-tense receipt in the same frame the
      // inline bg/border/aria-pressed stamp lands. Without this
      // call the label update waits until the next rAF-driven
      // renderText — on a cold phone that reads as a stale "I
      // listened" riding under the warm selected tile.
      ui.renderText();
      persistence.publishState();
    }
    return;
  }

  const orraAction = choices.actionForOrraChoice(choiceId);
  if (orraAction) {
    const nextRevision = state.save.revision + 1;
    const nextFact = episode.buildOrraRecognitionMemoryFact({
      playerId: state.player.id,
      action: orraAction,
      sessionId: episode.sessionId,
      revision: nextRevision,
    });
    state.save.revision = nextRevision;
    state.npcs.orra.memory = [nextFact];
    // Keep Orra's spoken surface in lockstep with her memory at the
    // mint site — and route the chosen action through the canonical
    // action→line map so `light-vigil`/`spare-vigil` can never bypass
    // `ORRA_RETURN_LINE_BY_ACTION[action]`.
    state.npcs.orra.lastLineId = choices.ORRA_RETURN_LINE_BY_ACTION[orraAction];
    state.npcs.orra.lastLine = choices.lineCopyForOrraLineId(state.npcs.orra.lastLineId);
    // #1173 done-gate: cite the return-line id as the served refs so the
    // aftersign/e2e/orra-served-recognition.spec.ts can prove Orra
    // recognized the vigil action by REFERENCE (not by English text).
    state.npcs.orra.lastLineMemoryRefs = [state.npcs.orra.lastLineId];
    // Both visible vigil choices commit a vigil outcome (story.endingId), but
    // the rendered card is the non-terminal "Saint Orra's vigil" card: play
    // continues through the red tag, the Bell Archive and the Unlit Door
    // before "End of Episode 1" (#3545). Lighting the vigil is the player's
    // visible acceptance of Orra's red tag, while sparing it commits the
    // distinct mercy outcome. The canonical forceSave() below persists either.
    if (choiceId === "light-vigil") {
      state.player.redTagAccepted = true;
    }
    if (choiceId === "light-vigil" || choiceId === "spare-vigil") {
      const ending = choices.resolveEpisodeOneEnding({
        packetSealed: choices.firstPacketSealedForIoFinal() ?? state.packet.sealed,
        redTagCarried: state.player.redTagAccepted === true,
        vigilAction: orraAction,
      });
      state.story.endingId = ending.id;
      state.story.endingCause = ending.cause ?? null;
      episode.setBeat("episode-one-ending");
      // The ending card is the terminal spoken surface; clear all earlier
      // beat-owned copy immediately because no later render is guaranteed
      // after this choice commits the ending.
      state.npcs.io.lastLine = "";
      state.npcs.io.lastLineMemoryRefs = [];
      document.querySelector("[data-aftersign-packet-choice-affordance]")?.remove();
      ui.stampIoSecondPacketPointer(document, null, "");
      if (ui.ioLedgerLine) {
        ui.ioLedgerLine.textContent = "";
        ui.ioLedgerLine.setAttribute("data-io-ledger-fact", "");
      }
      ui.renderEpisodeOneEnding(document, ending);
      // The ending is appended beneath the completed Act I dialogue. Pin its
      // bottom into the bounded HUD panel so phone players can read the whole
      // card without manually swiping.
      ui.scrollDialogueToNewestSection(document.getElementById("episodeOneEnding"));
      ui.renderSaintOrraEndingRecall();
      // Stamp `story.endingId` + `story.endingCause` onto window.__game
      // so #2259's consumer spec (and the sibling tap-driven e2e) can
      // read the shipped ending by id without reaching into DOM text.
      // #2261's acceptance: "Expose story.endingId on window.__game
      // snapshots so tests can assert on it (read-only)." We do this
      // in two places — here, so the live run surfaces it immediately
      // after the ending beat, and in lineForBeat()'s ending branch,
      // so a reloaded run also lands with the field published once
      // the beat is re-spoken.
      episode.publishEpisodeOneEndingToWindowGame(
        typeof window !== "undefined" ? window : undefined,
        ending,
      );
    }
    persistence.markStateDirty();
    await persistence.forceSave();
    persistence.publishState();
    return;
  }

  if (choiceId === "meet-orra") {
    // `meet-orra` is retained as the normal adapter target for the rendered
    // first-contact control; it is not an assertion-surface-only test hook.
    bindings.orraHasDialogueFloor = true;
    // M-ORRA-E1 (#1173) — the visible `#meetOrraButton` dispatches this
    // first-contact choice through the same canonical adapter as the vigil
    // controls. We only stamp the first-contact line id — no memory fact
    // (that's the vigil action's job), no story.endingId mutation (that's
    // `light-vigil`'s job alone).
    //
    // M3-E1 note (PR #2265 iter-6 — Soren AI006): the M3-E1
    // tap-played ending spec `episode-one-ending-served.spec.ts`
    // does NOT dispatch `meet-orra`. The vigil tray's render gate
    // (renderText) is `isNextJobBeat && !endingId` — no `meet-orra`
    // prerequisite and, since #2577, no acceptance prerequisite — so
    // the ending spec goes straight from the io-next-job beat into
    // `#lightVigilButton`. This branch persists
    // only to keep `orra-served-recognition.spec.ts` reachable.
    //
    // Defensive guard: a vigil tap commits `story.endingId`, and on
    // reload the ending branch hides `#vigilChoice` (and this button
    // inside it), so `meet-orra` is NOT reachable by tap after a vigil.
    // Post-reload recognition comes from boot hydration of Orra's
    // memory, which the served-recognition spec reads off window.__game.
    // If this action is ever dispatched while Orra already holds a vigil
    // fact, re-select the recalled return line (same selector the boot
    // hydration uses) instead of wiping it back to first contact. A
    // fresh slot (no fact) gets first contact.
    const orraLine = choices.selectOrraRecognitionLine(state.npcs.orra.memory);
    const orraLineId = orraLine?.lineId || choices.ORRA_FIRST_CONTACT_LINE_ID;
    state.npcs.orra.lastLineId = orraLineId;
    state.npcs.orra.lastLine = choices.lineCopyForOrraLineId(orraLineId);
    state.npcs.orra.lastLineMemoryRefs = orraLineId === choices.ORRA_FIRST_CONTACT_LINE_ID
      ? []
      : [orraLineId];
    // Meeting Orra is talk-only, but leaving the same three choices untouched
    // makes the job continuation unclear. Retire this one-shot control and
    // name the still-available primary action without changing the beat.
    const meetOrraButton = document.getElementById("meetOrraButton");
    if (meetOrraButton) {
      meetOrraButton.disabled = true;
      meetOrraButton.textContent = "Saint Orra heard you. Next: View next jobs.";
    }
    persistence.markStateDirty();
    persistence.publishState();
    return;
  }

  if (choiceId === "choose-return-tone") {
    // The return-tone action is only legal after the recognition beat
    // has been settled for at least RECOGNITION_SETTLE_MS. A single
    // DOM gesture can deliver `pointerdown` before, and `pointerup` /
    // `click` after, the `setBeat("io-return-recognition")` transition
    // — without this settle gate the click that meant "Return to Io"
    // is reinterpreted as the newly-rendered return-tone control on
    // the same finger stroke.
    //
    // Producer: the delivery-recognition setTimeout in `deliverPacket`
    // stamps `state.interaction.recognitionEnteredAt = performance.now()`
    // on the SAME callback that calls `setBeat("io-return-recognition")`,
    // so the stamp lands atomically with the beat transition. On a
    // reload the timer is intentionally NOT cancelled (see the note in
    // `reloadFromSave`) so `memoryBeat` publishes on schedule; the
    // stamp therefore lands with the beat transition after reload too,
    // and the same-gesture race window is guarded identically. When a
    // beat is entered by another path (e.g. `return-to-io` directly
    // advancing off a durable save) `recognitionEnteredAt` may remain
    // unset — `typeof === "number"` treats that as "settled" (gate
    // passes), the correct polarity: an already-settled restored beat
    // cannot itself be part of a same-gesture race.
    //
    // Why time and not frame count: `state._runtime` has no frame
    // producer (the rAF `tick()` does not maintain a counter — only
    // `_runtime.audio.*` fields exist), so a frame-index gate would
    // be dead code. `performance.now()` is monotonic and already used
    // for beat timing elsewhere in this file.
    //
    // #2174: the input adapter no longer writes `state.player.returnReason`
    // on click — ALL THREE return-surface buttons (acknowledge / skip /
    // deliver) stage into `state.interaction.pendingReturnReason`, and the
    // reason is committed HERE, only after BOTH the `beat` guard AND the
    // `RECOGNITION_SETTLE_MS` settle gate below pass. For the settle gate
    // to actually reject the same-gesture "Return to Io" → "Blunt return"
    // reinterpretation, `state.interaction.recognitionEnteredAt` must be
    // stamped on every path into `io-return-recognition` — the
    // `return-to-io` choice stamps it inside the input-adapter click
    // handler (see `stampRecognitionEntryIfReturnToIo` in inputAdapters.js);
    // the `deliverPacket()` setTimeout path stamps it at its own setBeat
    // site. The pending reason is CLEARED unconditionally on entry here,
    // so a stale stage from a rejected gesture never persists past the
    // next `choose-return-tone` dispatch.
    const pendingReason = state.interaction.pendingReturnReason ?? null;
    state.interaction.pendingReturnReason = null;
    const pendingDownAt = state.interaction.pendingReturnDownAt ?? null;
    state.interaction.pendingReturnDownAt = null;
    if (state.scene.beat !== "io-return-recognition") {
      return;
    }
    const enteredAt = state.interaction.recognitionEnteredAt;
    if (
      typeof enteredAt === "number"
      && performance.now() - enteredAt < choices.RECOGNITION_SETTLE_MS
    ) {
      return;
    }
    // #2181: a gesture that STARTED before the recognition beat began was
    // aimed at whatever the button said then ("Return to Io"), not at the
    // tone the ~1180ms auto-advance re-labelled it to. Refuse it; the
    // player's next deliberate tap on a tone commits normally.
    if (
      typeof pendingDownAt === "number"
      && typeof enteredAt === "number"
      && pendingDownAt < enteredAt
    ) {
      return;
    }
    if (
      typeof pendingReason === "string"
      && choices.IO_RETURN_TONE_OPTIONS.some((o) => o.id === pendingReason)
    ) {
      state.player.returnReason = pendingReason;
      persistence.markStateDirty();
    }
    // This was the fresh run's first deliberate return tone. Subsequent
    // recognition beats in this run may use only facts minted after reset.
    state.story.freshStartRecognition = false;
    episode.setBeat("return-tone-choice");
    // #1234: the tone the player just struck is marked "for later
    // episode use" in the script — persist it durably NOW, not at the
    // next incidental save. Without this, the last write was
    // deliverPacket()'s persist() at packet-delivered, so a reload
    // after choosing silently lost both the fork beat and
    // player.returnReason. forceSave writes local + authoritative
    // copies (same posture as the Orra mint branch above).
    await persistence.forceSave();
    persistence.publishState();
    return;
  }

  if (choiceId === "ask-for-next-job") {
    // M-CONTINUE-E1: advance from `return-tone-choice` into the
    // next-job beat authored in `packages/aftersign/next-job-beat.js`.
    // The trigger literal on the beat module (`after-return-tone-choice`)
    // is the contract this branch honors — same posture, same gate.
    if (state.scene.beat !== "return-tone-choice") {
      return;
    }
    // Io's handoff is a promise attached to the packet already on the
    // counter. Arm its identity now, not only after the optional
    // “Take the second packet” acknowledgement: a player can touch the
    // visible packet as soon as the red-tag job is spoken. Other
    // readers depend on this arming: `deliver-packet` at io-next-job
    // picks `delivery.id` from it, and the round-two board keeps the
    // "Red tag — Saint Orra" label from it. Do NOT disarm it here.
    //
    // #2577: this arming is NOT an acceptance. The Episode 1 ending
    // reads only `state.player.redTagAccepted`, which is set solely by
    // the visible "Take the second packet" (`accept-second-packet`) tap.
    // #3605: when the delivery just completed WAS the red tag, the next
    // board must not re-arm it — otherwise its packet and "Deliver packet"
    // replay "Red tag delivered to Saint Orra" for a job already done.
    const redTagJustDelivered = state.delivery?.id === "red-tag"
      && state.packet?.delivered === true;
    if (redTagJustDelivered) {
      state.player.secondPacketHandoffAccepted = false;
      state.delivery = { id: "blue-packet", outcome: "unknown" };
      if (ui.packetButton) {
        ui.packetButton.textContent = "Blue packet";
        ui.packetButton.dataset.packetJob = "blue-packet";
      }
    } else {
      state.player.secondPacketHandoffAccepted = true;
      state.delivery = { id: "red-tag", outcome: "unknown" };
      if (ui.packetButton) {
        ui.packetButton.textContent = "Red tag — Saint Orra · Keep the seal";
        ui.packetButton.dataset.packetJob = "red-tag";
      }
    }
    episode.setBeat("io-next-job");
    await persistence.forceSave();
    persistence.publishState();
    return;
  }

  if (choiceId === "accept-second-packet" || choiceId === "ask-what-changed") {
    if (
      state.scene.beat !== "io-next-job"
      || state.player.redTagDeliveredToSaintOrra === true
    ) {
      return;
    }
    // #2732: `== null` so a player shape missing the field (undefined)
    // still records the first tap instead of silently skipping it.
    if (state.player.redTagFirstTap == null) {
      state.player.redTagFirstTap = choiceId === "accept-second-packet"
        ? "take-second-packet"
        : "ask-what-changed";
    }
    const secondPacketCopy = choices.servedIoDialogue.secondPacketAcknowledgement({
      returnReason: state.player.returnReason,
      playerName: state.player.name,
    });
    const selectedChoice = secondPacketCopy.choices.find((choice) => choice.id === choiceId);
    if (selectedChoice) {
      if (choiceId === "accept-second-packet") {
        // The acceptance path leaves the player on io-next-job, where the
        // visible packet can be tapped before the alternate Deliver control.
        // Reset the job-local outcomes here too: otherwise that direct path
        // carries the blue packet's seal and route selection into the red tag.
        bindings.ioSecondPacketResponseLine = null;
        state.packet = {
          delivered: false,
          route: null,
          sealed: true,
          deliveredAt: null,
        };
        state.player.secondAction = null;
        ui.clearVisibleRouteSelections();
        state.player.secondPacketHandoffAccepted = true;
        // #2577: the explicit acceptance fact — the only input the
        // Episode 1 ending resolver accepts for "you accepted the red tag".
        state.player.redTagAccepted = true;
        state.delivery = { id: "red-tag", outcome: "unknown" };
        if (ui.packetButton) {
          ui.packetButton.textContent = "Red tag — Saint Orra · Keep the seal";
          ui.packetButton.dataset.packetJob = "red-tag";
        }
      }
      bindings.ioSecondPacketPointerChoiceId = selectedChoice.id;
      bindings.ioSecondPacketResponseLine = selectedChoice.response;
      state.npcs.io.lastLine = selectedChoice.response;
      state.npcs.io.lastLineMemoryRefs = [];
      persistence.markStateDirty();
      // #3454: accepting the visible red-tag choice mints the only ending
      // acceptance fact. Persist it before the player can reload or take a
      // later action; the alternate question remains presentation-only.
      if (choiceId === "accept-second-packet") {
        await persistence.forceSave();
      }
      ui.renderText();
      persistence.publishState();
    }
    return;
  }

  if (
    choiceId === "carry-name-to-bell-archive"
    || choiceId === "leave-name-with-orra"
  ) {
    const offeredAction = choices.orraPaybackActionForDelivery(state.delivery);
    const continuingEpisodeOneEnding = choiceId === "carry-name-to-bell-archive"
      && state.story.endingId?.startsWith("ending-")
      && document.getElementById("saintOrraNameCase");
    if (
      !continuingEpisodeOneEnding
      && (
        state.scene.beat !== "io-return-recognition"
        || choiceId !== offeredAction
        // #2804 F1: no red tag taken, or Orra's need line not shown → no carry.
        || state.player.redTagAccepted !== true
        || !document.getElementById("saintOrraReturnNeed")
      )
    ) {
      return;
    }
    // M3-E1 (#2260) — Soren PR #2264 review AI006: the earlier draft
    // called `setBeat(orraPaybackEndingBeat(choiceId))` where the
    // ending-beat id (`ending-bell-archive` / `ending-orra-keeps-name`)
    // is NOT in the engine's `AftersignStoryBeatId` union and no
    // renderer owns it — the tap landed on a beat nothing drew.
    // The engine's ending-beat renderer is #2259's slice; today the
    // commit is proven by the DURABLE record on
    // `state.player.orraPaybackAction` (survives reload via
    // deliverySnapshotState / applyRestoredState) plus the committed
    // data stamp on the payback button below. The beat deliberately
    // stays on `io-return-recognition` so the DOM remains in a beat
    // the renderer owns.
    const pendingButton = document.getElementById("orraPaybackAction");
    if (pendingButton) {
      pendingButton.disabled = true;
      pendingButton.setAttribute("data-pending", "true");
      pendingButton.setAttribute("aria-busy", "true");
      pendingButton.textContent = "Carrying name…";
    }
    state.player.orraPaybackAction = choiceId;
    // Mark the committed outcome on the button itself so the played
    // proof (`aftersign/e2e/orra-payback.playtest.spec.ts`) can
    // observe the tap landing without depending on a yet-unrendered
    // ending beat. The forward-hook ending-beat id is also surfaced
    // for #2259's downstream consumer; keeping the symbol imported
    // and read from here prevents a dead-import regression as the
    // consumer lands.
    const endingBeatId = choices.orraPaybackEndingBeat(choiceId);
    const committedButton = document.getElementById("orraPaybackAction");
    if (committedButton) {
      committedButton.setAttribute("data-orra-payback-committed", choiceId);
      committedButton.setAttribute("data-orra-payback-ending", endingBeatId);
      committedButton.disabled = true;
    }
    persistence.markStateDirty();
    await persistence.forceSave();
    if (choiceId === "carry-name-to-bell-archive") {
      ui.renderMaudBellArchive(document, {
        storedName: state.player.name,
        endingId: state.story.maudBellArchiveEndingId,
        endingName: state.story.maudBellArchiveName,
        onOpenDoor: () => { void choices.choose("open-unlit-door"); },
        onChooseDoor: (choiceId) => { void choices.choose(choiceId); },
        doorChoice: state.story.doorChoice,
        onSelect: (_selected, ending) => {
          state.story.maudBellArchiveEndingId = ending.id;
          // #2754: persist the chosen name so a restored card shows it.
          state.story.maudBellArchiveName = ending.name ?? null;
          persistence.markStateDirty();
          // renderBellArchiveScene awaits this promise before rendering the
          // terminal card, so the ending id is durable before the card shows.
          // publishState runs whether or not persistence succeeds.
          return persistence.persistAuthoritative({ dirty: true })
            .catch((err) => {
              // eslint-disable-next-line no-console
              console.warn(err);
            })
            .finally(() => persistence.publishState());
        },
      });
      // The name-card heading is the player's next decision context. Put it
      // at the top of the visible phone surface rather than only revealing
      // the final choice row at the bottom.
      ui.scrollDialogueToNewestSection(document.getElementById("episodeOneEnding"), { alignStart: true });
    }
    if (choiceId === "leave-name-with-orra") {
      const resolvedEnding = choices.resolveEpisodeOneEnding({
        packetSealed: choices.firstPacketSealedForIoFinal() ?? state.packet.sealed,
        redTagCarried: state.player.redTagAccepted === true,
        vigilAction: choices.latestOrraRecognitionMemory(state.npcs.orra.memory)?.action,
      });
      document.getElementById("saintOrraReturnNeed")?.remove();
      ui.renderEpisodeOneEnding(document, resolvedEnding, {
        onReplayEpisodeOne: () => episode.resetSliceSave({ keepMusic: true }),
        terminal: {
          title: "End of Episode 1",
          line: "The Bell Archive path is closed on this run. Replay Episode 1 to carry the name there.",
        },
      });
      ui.scrollDialogueToNewestSection(document.getElementById("episodeOneEnding"));
    }
    // The Orra choice remains terminal on this beat. Bell Archive instead
    // replaces the surface with Maud's name selection; the chosen Act II
    // ending is saved to story.maudBellArchiveEndingId (#2651).
    persistence.publishState();
    return;
  }

  if (choiceId === "carry-red-tag-to-saint-orra") {
    if (!state.story.endingId || state.player.redTagDeliveredToSaintOrra) return;
    // A durable save can take a network round-trip. Commit the visible control
    // first so a tap has immediate feedback and cannot submit twice.
    const carryControl = document.querySelector(
      'button[data-choice-id="carry-red-tag-to-saint-orra"]',
    );
    if (carryControl instanceof HTMLButtonElement) {
      carryControl.disabled = true;
      carryControl.setAttribute("aria-busy", "true");
      carryControl.setAttribute("data-pending", "true");
    }
    state.player.redTagDeliveredToSaintOrra = true;
    persistence.markStateDirty();
    try {
      await persistence.forceSave();
    } catch (error) {
      if (carryControl instanceof HTMLButtonElement) {
        carryControl.disabled = false;
        carryControl.removeAttribute("aria-busy");
        carryControl.removeAttribute("data-pending");
      }
      throw error;
    }
    ui.renderSaintOrraEndingRecall();
    persistence.publishState();
    return;
  }

  if (choiceId === "open-unlit-door") {
    if (!state.story.maudBellArchiveEndingId || state.story.maudBellArchiveDoorOpen) return;
    const doorControl = document.querySelector('button[data-choice-id="open-unlit-door"]');
    if (doorControl instanceof HTMLButtonElement) {
      doorControl.disabled = true;
      doorControl.setAttribute("aria-busy", "true");
      doorControl.setAttribute("data-pending", "true");
    }
    state.story.maudBellArchiveDoorOpen = true;
    persistence.markStateDirty();
    let persisted = false;
    try {
      persisted = await persistence.persistAuthoritative({ dirty: true });
    } catch (error) {
      // The persistence runtime normally reports failure with false, but a
      // transport rejection must follow the same rollback path.
      console.warn(error);
    }
    if (!persisted) {
      state.story.maudBellArchiveDoorOpen = false;
      persistence.markStateDirty();
      ui.renderMaudBellArchive(document, {
        storedName: state.player.name,
        endingId: state.story.maudBellArchiveEndingId,
        endingName: state.story.maudBellArchiveName,
        doorOpen: false,
        doorChoice: state.story.doorChoice,
        ioFinalDialogue: choices.resolveIoFinalDialogue({
          packetSealed: choices.firstPacketSealedForIoFinal(),
          doorChoice: state.story.doorChoice,
          bellArchiveName: state.story.maudBellArchiveName,
          bellArchiveEndingId: state.story.maudBellArchiveEndingId,
        }),
        onOpenDoor: () => { void choices.choose("open-unlit-door"); },
        onChooseDoor: (nextChoiceId) => { void choices.choose(nextChoiceId); },
        onBeginEpisodeTwo: episode.beginEpisodeTwo,
      });
      return;
    }
    persistence.publishState();
    // The door choices were pinned once, synchronously, before this save
    // resolved; the re-render after it can grow the card and push them below
    // the phone fold on a slow device. Re-pin with the settling scroll so
    // every door choice is in view before the player is asked to pick one.
    ui.scrollDialogueToNewestSection(document.querySelector(".maud-bell-archive__door-choices"));
    return;
  }

  if (["keep-official-record", "protect-private-lie", "hang-new-sign"].includes(choiceId)) {
    if (!state.story.maudBellArchiveDoorOpen || state.story.doorChoice) return;
    state.story.doorChoice = choiceId;
    persistence.markStateDirty();
    await persistence.forceSave();
    ui.renderMaudBellArchive(document, {
      storedName: state.player.name,
      endingId: state.story.maudBellArchiveEndingId,
      endingName: state.story.maudBellArchiveName,
      doorOpen: true,
      doorChoice: state.story.doorChoice,
      ioFinalDialogue: choices.resolveIoFinalDialogue({
        packetSealed: choices.firstPacketSealedForIoFinal(),
        doorChoice: state.story.doorChoice,
        bellArchiveName: state.story.maudBellArchiveName,
        bellArchiveEndingId: state.story.maudBellArchiveEndingId,
      }),
      onOpenDoor: () => { void choices.choose("open-unlit-door"); },
      onChooseDoor: (nextChoiceId) => { void choices.choose(nextChoiceId); },
      onBeginEpisodeTwo: episode.beginEpisodeTwo,
    });
    // #2935: the committed card ("End of Episode 1" + Begin Episode 2)
    // replaces the door card inside the bounded `.hud .panel` scroller. The
    // card's own scrollIntoView only reaches its inner scrollport, so pin the
    // outer panel to the new card's bottom edge here, as the name-choice path
    // already does. Without this the card stays below the fold until a swipe.
    ui.scrollDialogueToNewestSection(document.getElementById("episodeOneEnding"));
    persistence.publishState();
    return;
  }

  if (choiceId === "return-to-orra") {
    bindings.orraHasDialogueFloor = true;
    const selected = choices.selectOrraRecognitionLine(state.npcs.orra.memory);
    state.npcs.orra.lastLineId = selected.lineId;
    state.npcs.orra.lastLine = choices.lineCopyForOrraLineId(selected.lineId);
    state.npcs.orra.lastLineMemoryRefs = selected.lineId === choices.ORRA_FIRST_CONTACT_LINE_ID
      ? []
      : [selected.lineId];
    persistence.markStateDirty();
    persistence.publishState();
    return;
  }

  throw new Error(`Unknown AFTERSIGN choice: ${choiceId}`);
};

  return { choose };
};
