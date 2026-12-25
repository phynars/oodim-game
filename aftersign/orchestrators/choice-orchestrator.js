// Owns the served `choose(choiceId)` choice handler (moved verbatim from main.js, #3567).
// Every main.js binding it reads is injected through `deps`: main.js passes
// getters (read at call time, so names declared later in main.js raise no
// TDZ error) and setters for the main.js `let` bindings choose writes.
export const createChoiceOrchestrator = (deps) => {
  const choose = async (choiceId) => {
  // Both ending cards are terminal. Maud's card deliberately leaves the
  // Unlit Door available, but no stale control from an earlier beat may
  // replace its recorded bell outcome after the name choice has committed.
  const hasCompletedEnding = Boolean(
    deps.state.story.endingId || deps.state.story.maudBellArchiveEndingId,
  );
  if (
    hasCompletedEnding
    && !(deps.state.story.maudBellArchiveEndingId && deps.ACT_TWO_DOOR_CHOICE_IDS.has(choiceId))
    && !(deps.state.story.endingId && deps.POST_ENDING_CHOICE_IDS.has(choiceId))
  ) {
    // A terminal ending can render while the last choice's pointer sequence is
    // still in flight. Restore the Act I terminal beat only; Act II's card is
    // rendered from its durable ending id on the recognition beat.
    if (deps.state.story.endingId && deps.state.scene.beat !== "episode-one-ending") {
      deps.setBeat("episode-one-ending");
      deps.publishState();
    }
    return;
  }

  // Non-Orra choices still release the floor (prior behavior). Only the
  // Orra branches below GRANT it, so an Orra id rejected/handled by the
  // route controller can no longer grab the floor.
  if (choiceId !== "meet-orra" && choiceId !== "return-to-orra") {
    deps.orraHasDialogueFloor = false;
  }
  if (deps.routeChoiceController.input.choose(choiceId)) return;

  if (choiceId === "deliver-packet") {
    if (deps.state.scene.beat === "io-next-job") {
      deps.ioSecondPacketResponseLine = null;
      deps.state.packet = {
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
      deps.state.delivery = {
        id: deps.state.delivery?.id !== "blue-packet"
          && (deps.state.player.redTagAccepted === true
            || deps.state.player.secondPacketHandoffAccepted)
          ? "red-tag"
          : "blue-packet",
        outcome: "unknown",
      };
      deps.state.player.secondAction = null;
      deps.clearVisibleRouteSelections();
      if (deps.packetButton) {
        if (deps.state.delivery.id === "red-tag") {
          deps.packetButton.textContent = "Red tag — Saint Orra · Keep the seal";
          deps.packetButton.dataset.packetJob = "red-tag";
        } else {
          deps.packetButton.textContent = "Blue packet";
          deps.packetButton.dataset.packetJob = "blue-packet";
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
      deps.setBeat("packet-offered");
      deps.markStateDirty();
      // #3404: after a long-way first delivery, Io's extra recall line makes
      // the round-two tray taller than a 390x844 phone, and Deliver packet
      // opened below the fold. Pin it into view as the tray reveals, the
      // same way a job-offer tap does; a no-op when the page already fits.
      deps.scrollDialogueToNewestSection(deps.deliverButton);
      // #2911 follow-up: persist the round-two `packet-offered` beat to
      // the authoritative store. Without this save the Worker keeps the
      // `io-next-job` park written by `ask-for-next-job`, so a hard
      // navigation that loses localStorage restores round one's park
      // instead of the round-two completed-branch tray. Covered by
      // aftersign/e2e/aftersign-round-two-packet-offered-worker-restore.spec.ts.
      await deps.forceSave();
      deps.publishState();
      return;
    }
    deps.deliverPacket("contract-input");
    return;
  }

  if (choiceId === "return-to-io") {
    await deps.advance();
    return;
  }

  if (choiceId === "acknowledge-kiosk" || choiceId === "skip-kiosk-acknowledge") {
    // #736 M2-E1: the SECOND deliberate kiosk action. Only valid at
    // the packet-choice beat — before deliver-packet mints the
    // route-attention fact. Recording it later would arrive AFTER
    // the fact is stamped and would lie about the fact's object.
    // The beat stays "packet-choice"; this is a durable player-input
    // flag, not a beat transition.
    if (deps.state.scene.beat !== "packet-choice") {
      return;
    }
    const next = choiceId === "acknowledge-kiosk"
      ? deps.SECOND_ACTION.DONE
      : deps.SECOND_ACTION.SKIPPED;
    // Keep the commitment on the exact visible control the player touched.
    // `renderText()` intentionally leaves this selection state intact while
    // packet-choice remains active, so the response survives the next frame.
    const selectedRouteButton = choiceId === "acknowledge-kiosk"
      ? deps.acknowledgeRouteButton
      : deps.skipRouteButton;
    const unselectedRouteButton = choiceId === "acknowledge-kiosk"
      ? deps.skipRouteButton
      : deps.acknowledgeRouteButton;
    selectedRouteButton.setAttribute("aria-pressed", "true");
    selectedRouteButton.dataset.aftersignSelected = "true";
    selectedRouteButton.style.backgroundColor = "rgba(31, 91, 120, 0.92)";
    selectedRouteButton.style.borderColor = "rgba(173, 242, 255, 0.95)";
    unselectedRouteButton.setAttribute("aria-pressed", "false");
    delete unselectedRouteButton.dataset.aftersignSelected;
    unselectedRouteButton.style.backgroundColor = "";
    unselectedRouteButton.style.borderColor = "";
    if (deps.state.player.secondAction !== next) {
      deps.state.player.secondAction = next;
      deps.markStateDirty();
      // #2225: re-run the label writer so the tapped button's text
      // flips to its past-tense receipt in the same frame the
      // inline bg/border/aria-pressed stamp lands. Without this
      // call the label update waits until the next rAF-driven
      // renderText — on a cold phone that reads as a stale "I
      // listened" riding under the warm selected tile.
      deps.renderText();
      deps.publishState();
    }
    return;
  }

  const orraAction = deps.actionForOrraChoice(choiceId);
  if (orraAction) {
    const nextRevision = deps.state.save.revision + 1;
    const nextFact = deps.buildOrraRecognitionMemoryFact({
      playerId: deps.state.player.id,
      action: orraAction,
      sessionId: deps.sessionId,
      revision: nextRevision,
    });
    deps.state.save.revision = nextRevision;
    deps.state.npcs.orra.memory = [nextFact];
    // Keep Orra's spoken surface in lockstep with her memory at the
    // mint site — and route the chosen action through the canonical
    // action→line map so `light-vigil`/`spare-vigil` can never bypass
    // `ORRA_RETURN_LINE_BY_ACTION[action]`.
    deps.state.npcs.orra.lastLineId = deps.ORRA_RETURN_LINE_BY_ACTION[orraAction];
    deps.state.npcs.orra.lastLine = deps.lineCopyForOrraLineId(deps.state.npcs.orra.lastLineId);
    // #1173 done-gate: cite the return-line id as the served refs so the
    // aftersign/e2e/orra-served-recognition.spec.ts can prove Orra
    // recognized the vigil action by REFERENCE (not by English text).
    deps.state.npcs.orra.lastLineMemoryRefs = [deps.state.npcs.orra.lastLineId];
    // Both visible vigil choices commit a vigil outcome (story.endingId), but
    // the rendered card is the non-terminal "Saint Orra's vigil" card: play
    // continues through the red tag, the Bell Archive and the Unlit Door
    // before "End of Episode 1" (#3545). Lighting the vigil is the player's
    // visible acceptance of Orra's red tag, while sparing it commits the
    // distinct mercy outcome. The canonical forceSave() below persists either.
    if (choiceId === "light-vigil") {
      deps.state.player.redTagAccepted = true;
    }
    if (choiceId === "light-vigil" || choiceId === "spare-vigil") {
      const ending = deps.resolveEpisodeOneEnding({
        packetSealed: deps.firstPacketSealedForIoFinal() ?? deps.state.packet.sealed,
        redTagCarried: deps.state.player.redTagAccepted === true,
        vigilAction: orraAction,
      });
      deps.state.story.endingId = ending.id;
      deps.state.story.endingCause = ending.cause ?? null;
      deps.setBeat("episode-one-ending");
      // The ending card is the terminal spoken surface; clear all earlier
      // beat-owned copy immediately because no later render is guaranteed
      // after this choice commits the ending.
      deps.state.npcs.io.lastLine = "";
      deps.state.npcs.io.lastLineMemoryRefs = [];
      document.querySelector("[data-aftersign-packet-choice-affordance]")?.remove();
      deps.stampIoSecondPacketPointer(document, null, "");
      if (deps.ioLedgerLine) {
        deps.ioLedgerLine.textContent = "";
        deps.ioLedgerLine.setAttribute("data-io-ledger-fact", "");
      }
      deps.renderEpisodeOneEnding(document, ending);
      // The ending is appended beneath the completed Act I dialogue. Pin its
      // bottom into the bounded HUD panel so phone players can read the whole
      // card without manually swiping.
      deps.scrollDialogueToNewestSection(document.getElementById("episodeOneEnding"));
      deps.renderSaintOrraEndingRecall();
      // Stamp `story.endingId` + `story.endingCause` onto window.__game
      // so #2259's consumer spec (and the sibling tap-driven e2e) can
      // read the shipped ending by id without reaching into DOM text.
      // #2261's acceptance: "Expose story.endingId on window.__game
      // snapshots so tests can assert on it (read-only)." We do this
      // in two places — here, so the live run surfaces it immediately
      // after the ending beat, and in lineForBeat()'s ending branch,
      // so a reloaded run also lands with the field published once
      // the beat is re-spoken.
      deps.publishEpisodeOneEndingToWindowGame(
        typeof window !== "undefined" ? window : undefined,
        ending,
      );
    }
    deps.markStateDirty();
    await deps.forceSave();
    deps.publishState();
    return;
  }

  if (choiceId === "meet-orra") {
    // `meet-orra` is retained as the normal adapter target for the rendered
    // first-contact control; it is not an assertion-surface-only test hook.
    deps.orraHasDialogueFloor = true;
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
    const orraLine = deps.selectOrraRecognitionLine(deps.state.npcs.orra.memory);
    const orraLineId = orraLine?.lineId || deps.ORRA_FIRST_CONTACT_LINE_ID;
    deps.state.npcs.orra.lastLineId = orraLineId;
    deps.state.npcs.orra.lastLine = deps.lineCopyForOrraLineId(orraLineId);
    deps.state.npcs.orra.lastLineMemoryRefs = orraLineId === deps.ORRA_FIRST_CONTACT_LINE_ID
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
    deps.markStateDirty();
    deps.publishState();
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
    const pendingReason = deps.state.interaction.pendingReturnReason ?? null;
    deps.state.interaction.pendingReturnReason = null;
    const pendingDownAt = deps.state.interaction.pendingReturnDownAt ?? null;
    deps.state.interaction.pendingReturnDownAt = null;
    if (deps.state.scene.beat !== "io-return-recognition") {
      return;
    }
    const enteredAt = deps.state.interaction.recognitionEnteredAt;
    if (
      typeof enteredAt === "number"
      && performance.now() - enteredAt < deps.RECOGNITION_SETTLE_MS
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
      && deps.IO_RETURN_TONE_OPTIONS.some((o) => o.id === pendingReason)
    ) {
      deps.state.player.returnReason = pendingReason;
      deps.markStateDirty();
    }
    // This was the fresh run's first deliberate return tone. Subsequent
    // recognition beats in this run may use only facts minted after reset.
    deps.state.story.freshStartRecognition = false;
    deps.setBeat("return-tone-choice");
    // #1234: the tone the player just struck is marked "for later
    // episode use" in the script — persist it durably NOW, not at the
    // next incidental save. Without this, the last write was
    // deliverPacket()'s persist() at packet-delivered, so a reload
    // after choosing silently lost both the fork beat and
    // player.returnReason. forceSave writes local + authoritative
    // copies (same posture as the Orra mint branch above).
    await deps.forceSave();
    deps.publishState();
    return;
  }

  if (choiceId === "ask-for-next-job") {
    // M-CONTINUE-E1: advance from `return-tone-choice` into the
    // next-job beat authored in `packages/aftersign/next-job-beat.js`.
    // The trigger literal on the beat module (`after-return-tone-choice`)
    // is the contract this branch honors — same posture, same gate.
    if (deps.state.scene.beat !== "return-tone-choice") {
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
    const redTagJustDelivered = deps.state.delivery?.id === "red-tag"
      && deps.state.packet?.delivered === true;
    if (redTagJustDelivered) {
      deps.state.player.secondPacketHandoffAccepted = false;
      deps.state.delivery = { id: "blue-packet", outcome: "unknown" };
      if (deps.packetButton) {
        deps.packetButton.textContent = "Blue packet";
        deps.packetButton.dataset.packetJob = "blue-packet";
      }
    } else {
      deps.state.player.secondPacketHandoffAccepted = true;
      deps.state.delivery = { id: "red-tag", outcome: "unknown" };
      if (deps.packetButton) {
        deps.packetButton.textContent = "Red tag — Saint Orra · Keep the seal";
        deps.packetButton.dataset.packetJob = "red-tag";
      }
    }
    deps.setBeat("io-next-job");
    await deps.forceSave();
    deps.publishState();
    return;
  }

  if (choiceId === "accept-second-packet" || choiceId === "ask-what-changed") {
    if (
      deps.state.scene.beat !== "io-next-job"
      || deps.state.player.redTagDeliveredToSaintOrra === true
    ) {
      return;
    }
    // #2732: `== null` so a player shape missing the field (undefined)
    // still records the first tap instead of silently skipping it.
    if (deps.state.player.redTagFirstTap == null) {
      deps.state.player.redTagFirstTap = choiceId === "accept-second-packet"
        ? "take-second-packet"
        : "ask-what-changed";
    }
    const secondPacketCopy = deps.servedIoDialogue.secondPacketAcknowledgement({
      returnReason: deps.state.player.returnReason,
      playerName: deps.state.player.name,
    });
    const selectedChoice = secondPacketCopy.choices.find((choice) => choice.id === choiceId);
    if (selectedChoice) {
      if (choiceId === "accept-second-packet") {
        // The acceptance path leaves the player on io-next-job, where the
        // visible packet can be tapped before the alternate Deliver control.
        // Reset the job-local outcomes here too: otherwise that direct path
        // carries the blue packet's seal and route selection into the red tag.
        deps.ioSecondPacketResponseLine = null;
        deps.state.packet = {
          delivered: false,
          route: null,
          sealed: true,
          deliveredAt: null,
        };
        deps.state.player.secondAction = null;
        deps.clearVisibleRouteSelections();
        deps.state.player.secondPacketHandoffAccepted = true;
        // #2577: the explicit acceptance fact — the only input the
        // Episode 1 ending resolver accepts for "you accepted the red tag".
        deps.state.player.redTagAccepted = true;
        deps.state.delivery = { id: "red-tag", outcome: "unknown" };
        if (deps.packetButton) {
          deps.packetButton.textContent = "Red tag — Saint Orra · Keep the seal";
          deps.packetButton.dataset.packetJob = "red-tag";
        }
      }
      deps.ioSecondPacketPointerChoiceId = selectedChoice.id;
      deps.ioSecondPacketResponseLine = selectedChoice.response;
      deps.state.npcs.io.lastLine = selectedChoice.response;
      deps.state.npcs.io.lastLineMemoryRefs = [];
      deps.markStateDirty();
      // #3454: accepting the visible red-tag choice mints the only ending
      // acceptance fact. Persist it before the player can reload or take a
      // later action; the alternate question remains presentation-only.
      if (choiceId === "accept-second-packet") {
        await deps.forceSave();
      }
      deps.renderText();
      deps.publishState();
    }
    return;
  }

  if (
    choiceId === "carry-name-to-bell-archive"
    || choiceId === "leave-name-with-orra"
  ) {
    const offeredAction = deps.orraPaybackActionForDelivery(deps.state.delivery);
    const continuingEpisodeOneEnding = choiceId === "carry-name-to-bell-archive"
      && deps.state.story.endingId?.startsWith("ending-")
      && document.getElementById("saintOrraNameCase");
    if (
      !continuingEpisodeOneEnding
      && (
        deps.state.scene.beat !== "io-return-recognition"
        || choiceId !== offeredAction
        // #2804 F1: no red tag taken, or Orra's need line not shown → no carry.
        || deps.state.player.redTagAccepted !== true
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
    deps.state.player.orraPaybackAction = choiceId;
    // Mark the committed outcome on the button itself so the played
    // proof (`aftersign/e2e/orra-payback.playtest.spec.ts`) can
    // observe the tap landing without depending on a yet-unrendered
    // ending beat. The forward-hook ending-beat id is also surfaced
    // for #2259's downstream consumer; keeping the symbol imported
    // and read from here prevents a dead-import regression as the
    // consumer lands.
    const endingBeatId = deps.orraPaybackEndingBeat(choiceId);
    const committedButton = document.getElementById("orraPaybackAction");
    if (committedButton) {
      committedButton.setAttribute("data-orra-payback-committed", choiceId);
      committedButton.setAttribute("data-orra-payback-ending", endingBeatId);
      committedButton.disabled = true;
    }
    deps.markStateDirty();
    await deps.forceSave();
    if (choiceId === "carry-name-to-bell-archive") {
      deps.renderMaudBellArchive(document, {
        storedName: deps.state.player.name,
        endingId: deps.state.story.maudBellArchiveEndingId,
        endingName: deps.state.story.maudBellArchiveName,
        onOpenDoor: () => { void deps.choose("open-unlit-door"); },
        onChooseDoor: (choiceId) => { void deps.choose(choiceId); },
        doorChoice: deps.state.story.doorChoice,
        onSelect: (_selected, ending) => {
          deps.state.story.maudBellArchiveEndingId = ending.id;
          // #2754: persist the chosen name so a restored card shows it.
          deps.state.story.maudBellArchiveName = ending.name ?? null;
          deps.markStateDirty();
          // renderBellArchiveScene awaits this promise before rendering the
          // terminal card, so the ending id is durable before the card shows.
          // publishState runs whether or not persistence succeeds.
          return deps.persistAuthoritative({ dirty: true })
            .catch((err) => {
              // eslint-disable-next-line no-console
              console.warn(err);
            })
            .finally(() => deps.publishState());
        },
      });
      // The name-card heading is the player's next decision context. Put it
      // at the top of the visible phone surface rather than only revealing
      // the final choice row at the bottom.
      deps.scrollDialogueToNewestSection(document.getElementById("episodeOneEnding"), { alignStart: true });
    }
    if (choiceId === "leave-name-with-orra") {
      const resolvedEnding = deps.resolveEpisodeOneEnding({
        packetSealed: deps.firstPacketSealedForIoFinal() ?? deps.state.packet.sealed,
        redTagCarried: deps.state.player.redTagAccepted === true,
        vigilAction: deps.latestOrraRecognitionMemory(deps.state.npcs.orra.memory)?.action,
      });
      document.getElementById("saintOrraReturnNeed")?.remove();
      deps.renderEpisodeOneEnding(document, resolvedEnding, {
        onReplayEpisodeOne: () => deps.resetSliceSave({ keepMusic: true }),
        terminal: {
          title: "End of Episode 1",
          line: "The Bell Archive path is closed on this run. Replay Episode 1 to carry the name there.",
        },
      });
      deps.scrollDialogueToNewestSection(document.getElementById("episodeOneEnding"));
    }
    // The Orra choice remains terminal on this beat. Bell Archive instead
    // replaces the surface with Maud's name selection; the chosen Act II
    // ending is saved to story.maudBellArchiveEndingId (#2651).
    deps.publishState();
    return;
  }

  if (choiceId === "carry-red-tag-to-saint-orra") {
    if (!deps.state.story.endingId || deps.state.player.redTagDeliveredToSaintOrra) return;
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
    deps.state.player.redTagDeliveredToSaintOrra = true;
    deps.markStateDirty();
    try {
      await deps.forceSave();
    } catch (error) {
      if (carryControl instanceof HTMLButtonElement) {
        carryControl.disabled = false;
        carryControl.removeAttribute("aria-busy");
        carryControl.removeAttribute("data-pending");
      }
      throw error;
    }
    deps.renderSaintOrraEndingRecall();
    deps.publishState();
    return;
  }

  if (choiceId === "open-unlit-door") {
    if (!deps.state.story.maudBellArchiveEndingId || deps.state.story.maudBellArchiveDoorOpen) return;
    const doorControl = document.querySelector('button[data-choice-id="open-unlit-door"]');
    if (doorControl instanceof HTMLButtonElement) {
      doorControl.disabled = true;
      doorControl.setAttribute("aria-busy", "true");
      doorControl.setAttribute("data-pending", "true");
    }
    deps.state.story.maudBellArchiveDoorOpen = true;
    deps.markStateDirty();
    let persisted = false;
    try {
      persisted = await deps.persistAuthoritative({ dirty: true });
    } catch (error) {
      // The persistence runtime normally reports failure with false, but a
      // transport rejection must follow the same rollback path.
      console.warn(error);
    }
    if (!persisted) {
      deps.state.story.maudBellArchiveDoorOpen = false;
      deps.markStateDirty();
      deps.renderMaudBellArchive(document, {
        storedName: deps.state.player.name,
        endingId: deps.state.story.maudBellArchiveEndingId,
        endingName: deps.state.story.maudBellArchiveName,
        doorOpen: false,
        doorChoice: deps.state.story.doorChoice,
        ioFinalDialogue: deps.resolveIoFinalDialogue({
          packetSealed: deps.firstPacketSealedForIoFinal(),
          doorChoice: deps.state.story.doorChoice,
          bellArchiveName: deps.state.story.maudBellArchiveName,
          bellArchiveEndingId: deps.state.story.maudBellArchiveEndingId,
        }),
        onOpenDoor: () => { void deps.choose("open-unlit-door"); },
        onChooseDoor: (nextChoiceId) => { void deps.choose(nextChoiceId); },
        onBeginEpisodeTwo: deps.beginEpisodeTwo,
      });
      return;
    }
    deps.publishState();
    // The door choices were pinned once, synchronously, before this save
    // resolved; the re-render after it can grow the card and push them below
    // the phone fold on a slow device. Re-pin with the settling scroll so
    // every door choice is in view before the player is asked to pick one.
    deps.scrollDialogueToNewestSection(document.querySelector(".maud-bell-archive__door-choices"));
    return;
  }

  if (["keep-official-record", "protect-private-lie", "hang-new-sign"].includes(choiceId)) {
    if (!deps.state.story.maudBellArchiveDoorOpen || deps.state.story.doorChoice) return;
    deps.state.story.doorChoice = choiceId;
    deps.markStateDirty();
    await deps.forceSave();
    deps.renderMaudBellArchive(document, {
      storedName: deps.state.player.name,
      endingId: deps.state.story.maudBellArchiveEndingId,
      endingName: deps.state.story.maudBellArchiveName,
      doorOpen: true,
      doorChoice: deps.state.story.doorChoice,
      ioFinalDialogue: deps.resolveIoFinalDialogue({
        packetSealed: deps.firstPacketSealedForIoFinal(),
        doorChoice: deps.state.story.doorChoice,
        bellArchiveName: deps.state.story.maudBellArchiveName,
        bellArchiveEndingId: deps.state.story.maudBellArchiveEndingId,
      }),
      onOpenDoor: () => { void deps.choose("open-unlit-door"); },
      onChooseDoor: (nextChoiceId) => { void deps.choose(nextChoiceId); },
      onBeginEpisodeTwo: deps.beginEpisodeTwo,
    });
    // #2935: the committed card ("End of Episode 1" + Begin Episode 2)
    // replaces the door card inside the bounded `.hud .panel` scroller. The
    // card's own scrollIntoView only reaches its inner scrollport, so pin the
    // outer panel to the new card's bottom edge here, as the name-choice path
    // already does. Without this the card stays below the fold until a swipe.
    deps.scrollDialogueToNewestSection(document.getElementById("episodeOneEnding"));
    deps.publishState();
    return;
  }

  if (choiceId === "return-to-orra") {
    deps.orraHasDialogueFloor = true;
    const selected = deps.selectOrraRecognitionLine(deps.state.npcs.orra.memory);
    deps.state.npcs.orra.lastLineId = selected.lineId;
    deps.state.npcs.orra.lastLine = deps.lineCopyForOrraLineId(selected.lineId);
    deps.state.npcs.orra.lastLineMemoryRefs = selected.lineId === deps.ORRA_FIRST_CONTACT_LINE_ID
      ? []
      : [selected.lineId];
    deps.markStateDirty();
    deps.publishState();
    return;
  }

  throw new Error(`Unknown AFTERSIGN choice: ${choiceId}`);
};

  return { choose };
};
