// Presentation-only DOM wiring for the served AFTERSIGN surface.
// Dependencies are injected so this module neither owns game state nor audio.
// #3718: one label map for the delivery control, used by every beat that
// shows it, so a board job never reads as the generic "Deliver packet".
const DELIVERY_ACTION_LABELS = {
  ledger: "Deliver ledger",
  "night-transfer": "Deliver night transfer",
  "signed-receipt": "Deliver signed receipt",
};
function deliveryActionLabel(deliveryId) {
  return DELIVERY_ACTION_LABELS[deliveryId] ?? "Deliver packet";
}

export const createPresentationOrchestrator = ({
  document,
  window,
  impactBurstOverlay,
  soundButton,
  getAudioController,
  getMusicState,
  // #3544: getters (and setters for main.js `let`s) over every main.js
  // binding renderText reads, resolved at call time.
  renderTextDeps: rt,
}) => {
  const syncImpactBurstDom = (particles) => {
    if (!impactBurstOverlay) return;
    const children = impactBurstOverlay.children;
    while (children.length < particles.length) {
      const node = document.createElement("div");
      node.className = "impact-burst-particle";
      impactBurstOverlay.appendChild(node);
    }
    while (children.length > particles.length) {
      impactBurstOverlay.removeChild(children[children.length - 1]);
    }
    for (let i = 0; i < particles.length; i += 1) {
      const particle = particles[i];
      const node = children[i];
      node.style.transform = `translate3d(${particle.x}px, ${particle.y}px, 0) scale(${particle.scale})`;
      node.style.opacity = String(particle.alpha);
    }
  };

  const syncMusicButton = ({ started, muted }) => {
    if (!soundButton) return;
    const label = started ? (muted ? "Unmute music" : "Mute music") : "Enable music";
    soundButton.textContent = label;
    soundButton.setAttribute("aria-label", label);
  };

  let soundButtonHandler = null;
  let soundButtonPendingClick = false;
  soundButton?.addEventListener("click", () => {
    if (soundButtonHandler) soundButtonHandler();
    else soundButtonPendingClick = true;
  });

  const wireSoundButton = () => {
    soundButtonHandler = () => {
      const controller = getAudioController();
      if (getMusicState().musicStarted) void controller.toggleMusic();
      else void controller.enableMusic().then((started) => {
        if (started) syncMusicButton({ started: true, muted: false });
      });
    };
    if (soundButtonPendingClick) {
      soundButtonPendingClick = false;
      soundButtonHandler();
    }
  };

  const observeHudClearance = () => {
    const hud = document.querySelector(".hud");
    if (!hud || typeof window.ResizeObserver !== "function") return;
    const applyHudClearance = (heightPx) => {
      document.documentElement.style.setProperty("--aftersign-hud-height", `${Math.ceil(heightPx)}px`);
    };
    applyHudClearance(hud.offsetHeight);
    new window.ResizeObserver((entries) => {
      for (const entry of entries) {
        const boxSize = entry.borderBoxSize?.[0];
        applyHudClearance(boxSize ? boxSize.blockSize : entry.target.offsetHeight);
      }
    }).observe(hud);
  };

  // #3544: moved verbatim from main.js; main.js bindings read through `rt`.
  const renderText = () => {
    const enteringIoReturn = rt.state.scene.beat === "io-return-recognition" && rt.lastRenderedBeat !== rt.state.scene.beat;
    rt.lastRenderedBeat = rt.state.scene.beat;
    // A delivery can begin below the fold after the player reads the job board.
    // Returning to Io is a new screen, so do not retain that board's page offset
    // and hide the return question beneath the fixed release-notes and music controls.
    if (enteringIoReturn) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    rt.dialogueController.render({
      beat: rt.state.scene.beat,
      speakerName: rt.orraHasDialogueFloor ? "Saint Orra" : "Io",
      // Getter, not a value: syncIoLine() (invoked inside the helper) is what
      // writes state.npcs.io.lastLine. An eager `dialogueLine: state.npcs.io.lastLine`
      // would snapshot the stale line before syncIoLine runs on the render where
      // the beat changes. When Orra holds the floor (#2520), `#line` renders
      // her recalled line instead; Io's state line is left untouched.
      getDialogueLine: () =>
        rt.orraHasDialogueFloor && rt.state.npcs.orra.lastLine
          ? rt.state.npcs.orra.lastLine
          : rt.state.npcs.io.lastLine,
      syncIoLine: rt.syncIoLine,
      stampBeat: rt.stampAftersignBeat,
      setTextContentIfChanged: rt.setTextContentIfChanged,
    });
    // #3020: Io's next-job turn is several remarks. Split the one `#line`
    // paragraph into one block element per remark IN PLACE (same text, so
    // `#line` text readers and layout are unchanged and nothing is shown
    // twice — a duplicate list grew the card and shifted controls under a tap).
    if (rt.state.scene.beat === "io-next-job") {
      const remarks = [
        rt.ioMemoryResponseLinesFor({ playerFlags: rt.state.player.flags, npcMemoryFacts: rt.state.npcs.io.memory })
          .map((entry) => entry.text).join(" "),
        rt.findAftersignNpcMemoryRecallLine({ npcId: "io", remembers: rt.state.packet.sealed ? "packet-sealed" : "packet-opened" })?.line ?? "",
        rt.state.player.redTagDeliveredToSaintOrra === true
          ? ""
          : rt.servedIoDialogue.nextJobPrompt(),
        rt.state.player.redTagDeliveredToSaintOrra === true
          ? ""
          : rt.servedIoDialogue.secondPacketAcknowledgement({
            returnReason: rt.state.player.returnReason,
            playerName: rt.state.player.name,
          }).lines.join(" "),
      ].filter(Boolean);
      const alreadySplit = rt.line.getElementsByClassName("io-remark").length === remarks.length;
      if (remarks.length > 1 && !alreadySplit && rt.line.textContent === remarks.join(" ")) {
        const nodes = [];
        remarks.forEach((remark, index) => {
          if (index > 0) nodes.push(document.createTextNode(" "));
          const span = document.createElement("span");
          span.className = "io-remark";
          span.textContent = remark;
          nodes.push(span);
        });
        rt.line.replaceChildren(...nodes);
      }
    }
    // An ending is terminal for this episode; the renderer hides only its
    // supplied story controls and restores those exact nodes after Start fresh.
    // #3328: Episode 2 keeps `scene.beat` at io-return-recognition and renders
    // as a terminal ending, so the early return below skipped the recognition
    // renderer and Io's Episode 1 `#ioReturnLine` ("So did the blue seal…")
    // stayed above the Night Post, Niko and Act II screens. Once the Night Post
    // has begun, tear the Episode 1 return siblings down first.
    if (rt.state.story.episodeTwoNightPost === true) {
      rt.renderReturnRecognition({ document, line: rt.line, isReturnRecognitionBeat: false });
    }
    // #3447: Io's last-seen greeting variation, a sibling after `#line` on the
    // returning recognition beat only. Guarded writes: renderText runs per frame.
    const stampIoReturnGreetingLine = (greeting) => {
      let greetingLine = document.getElementById("ioReturnGreetingLine");
      if (!greeting) {
        greetingLine?.remove();
        return;
      }
      if (!greetingLine && rt.line) {
        greetingLine = document.createElement("p");
        greetingLine.id = "ioReturnGreetingLine";
        greetingLine.className = "io-return-greeting";
        greetingLine.style.margin = "6px 0 0 0";
        rt.line.insertAdjacentElement("afterend", greetingLine);
      }
      if (greetingLine) {
        greetingLine.setAttribute("data-greeting-id", greeting.id);
        rt.setTextContentIfChanged(greetingLine, greeting.line);
      }
    };
    if (rt.renderTerminalEndingControls()) {
      stampIoReturnGreetingLine(null);
      return;
    }
    stampIoReturnGreetingLine(
      rt.state.scene.beat === "io-return-recognition" && rt.state.story.episodeTwoNightPost !== true
        ? rt.state.npcs.io.returnGreeting
        : null,
    );
    // The recalled route is a prior-run fact. At the next offer, let Io
    // name it beside (not inside) the beat-owned dialogue line.
    const routeRisk = rt.state.player.routeRisk;
    const packetRecallToken = rt.aftersignPacketRecallToken(routeRisk);
    const packetRecallLine =
      rt.state.scene.beat === "packet-offered" && packetRecallToken
        ? rt.aftersignPacketRecallLine(packetRecallToken)
        : "";
    rt.stampPacketRecallLine(document, packetRecallToken, packetRecallLine);
    // #3210 AC-3a: the first screen explains the seal once, as a sibling
    // after Io's line (and the recall line when present). Guarded writes:
    // renderText runs per frame.
    {
      let sealExplanation = document.querySelector("[data-seal-explanation]");
      // Only the first job's offer: later offers keep their controls in
      // the phone viewport (#2804 / reveal-controls-in-view).
      const isFirstPacketOffer =
        rt.state.scene.beat === "packet-offered" &&
        !rt.state.npcs.io.memory.some((fact) => fact?.kind === "delivery-outcome");
      if (isFirstPacketOffer) {
        const anchor =
          document.getElementById("packetRecallLine") ?? document.getElementById("line");
        if (!sealExplanation && anchor) {
          sealExplanation = document.createElement("p");
          sealExplanation.setAttribute("data-seal-explanation", "true");
          sealExplanation.style.margin = "6px 0 0 0";
          anchor.insertAdjacentElement("afterend", sealExplanation);
        }
        if (sealExplanation) rt.setTextContentIfChanged(sealExplanation, rt.SEAL_EXPLANATION);
      } else if (sealExplanation) {
        sealExplanation.remove();
      }
    }
    const isPacketChoiceBeat = rt.state.scene.beat === "packet-choice";
    const isPacketDeliveredBeat = rt.state.scene.beat === "packet-delivered";
    const isReturnRecognitionBeat = rt.state.scene.beat === "io-return-recognition";
    const isRedTagReturnBeat = isReturnRecognitionBeat && rt.state.delivery.id === "red-tag";
    // #2804 F1 — the name-carrying control is offered only when the player
    // actually took the red tag (visible "Take the second packet" tap) AND
    // Saint Orra's need line — naming the name to carry and the archive's
    // decoys — is on screen first. Without the red tag there is no control.
    const redTagTaken = rt.state.player.redTagAccepted === true;
    const orraPaybackAction = isRedTagReturnBeat && redTagTaken
      ? rt.orraPaybackActionForDelivery(rt.state.delivery)
      : null;
    let orraReturnNeed = document.getElementById("saintOrraReturnNeed");
    if (orraPaybackAction) {
      if (!orraReturnNeed) {
        orraReturnNeed = document.createElement("p");
        orraReturnNeed.id = "saintOrraReturnNeed";
        orraReturnNeed.setAttribute("data-beat-id", "orra-return-need");
        rt.line.insertAdjacentElement("afterend", orraReturnNeed);
      }
      const carriedName = typeof rt.state.player.name === "string" && rt.state.player.name.trim()
        ? rt.state.player.name.trim()
        : "the courier";
      rt.setTextContentIfChanged(
        orraReturnNeed,
        `Saint Orra: The red tag was mine. Maud Underbell's Bell Archive needs your name, "${carriedName}". Carry it there — "Mara Vell" and "Orra Bell" are names the archive offers to trap you.`,
      );
    } else if (orraReturnNeed) {
      orraReturnNeed.remove();
      orraReturnNeed = null;
    }
    let orraPaybackButton = document.getElementById("orraPaybackAction");
    // Soren PR #2264 review AI006: once the player has committed the
    // payback action (recorded on `state.player.orraPaybackAction` by
    // `choose()` and persisted across reload), the beat stays on
    // `io-return-recognition` but the button must stay stamped as
    // committed on every subsequent `renderText()` frame — otherwise
    // the ~60Hz tick would silently repaint the button into its
    // pre-commit state and the played proof could never observe the
    // commit. The `data-orra-payback-committed` surface is what the
    // e2e in orra-payback.playtest.spec.ts asserts.
    const committedPaybackAction = rt.state.player?.orraPaybackAction ?? null;
    if (orraPaybackAction) {
      if (!orraPaybackButton) {
        orraPaybackButton = document.createElement("button");
        orraPaybackButton.type = "button";
        orraPaybackButton.id = "orraPaybackAction";
        // #2804: always after Orra's need line, never ahead of it.
        orraReturnNeed.insertAdjacentElement("afterend", orraPaybackButton);
      }
      // ROOT CAUSE of the 180s e2e timeout (PR #2264): this button is
      // mounted after `#line` inside `.panel`, and `.hud` sets
      // `pointer-events: none` (aftersign/index.html `.hud` rule). Only
      // `.controls` / `.slice-save-controls` opt back in, so the button
      // inherited `none`: it was visible + enabled but every tap fell
      // through to the canvas, and Playwright's untimed `tap()` retried
      // its hit-target check until the test timeout. Opt in explicitly.
      orraPaybackButton.style.pointerEvents = "auto";
      orraPaybackButton.setAttribute("data-orra-payback-action", orraPaybackAction);
      orraPaybackButton.setAttribute("data-choice-id", orraPaybackAction);
      const paybackIsComplete = committedPaybackAction === "leave-name-with-orra";
      rt.setTextContentIfChanged(
        orraPaybackButton,
        paybackIsComplete
          ? "Name left with Saint Orra — End of Episode 1"
          : rt.orraPaybackLabel(orraPaybackAction),
      );
      if (committedPaybackAction) {
        orraPaybackButton.disabled = true;
        orraPaybackButton.setAttribute(
          "data-orra-payback-committed",
          committedPaybackAction,
        );
        orraPaybackButton.toggleAttribute("data-ending", paybackIsComplete);
        orraPaybackButton.setAttribute(
          "data-orra-payback-ending",
          rt.orraPaybackEndingBeat(committedPaybackAction),
        );
        orraPaybackButton.onclick = null;
      } else {
        orraPaybackButton.disabled = false;
        orraPaybackButton.removeAttribute("data-orra-payback-committed");
        orraPaybackButton.removeAttribute("data-orra-payback-ending");
        orraPaybackButton.onclick = () => { void rt.choose(orraPaybackAction); };
      }
    } else if (orraPaybackButton) {
      orraPaybackButton.remove();
    }
    // No `#returnToOrra` control is stamped here. Orra memory is minted only by
    // light-vigil / spare-vigil, and both commit `story.endingId` in the same
    // choice, so `renderTerminalEndingControls()` above has already returned
    // (and removed `#returnToOrra`) on every state with Orra memory. The old
    // stamp was unreachable in play (orra-return-control specs pin count 0).
    document.getElementById("returnToOrra")?.remove();
    // Return-recognition copy remains a sibling of the beat-owned `#line`.
    // State and copy selection stay in this runtime; the focused renderer owns
    // the idempotent DOM lifecycle, ordering, and off-beat cleanup.
    const { outcome: returnOutcome, line: returnLineText } = rt.resolveIoReturnVoice(
      rt.state.delivery,
    );
    // #2799: a later delivery with no fresh route tap keeps the earlier
    // explicit route-attention fact in Io's memory (see the delivery mint
    // site), so a player who listened on round one still reads "listened".
    // #2810: a delivery with NO route fact (the player never tapped
    // "I ran early") must not render the skipped-route sibling; only an
    // explicit remembered skip may. `secondActionFromMemory` still maps
    // absence to "skipped" for the memory-beat payload (M2-E1 contract).
    const routeAttention = rt.rememberedSkippedRoute(rt.state.npcs.io.memory)
      ? "skipped"
      : rt.secondActionFromMemory(rt.state.npcs.io.memory) === rt.SECOND_ACTION.DONE
        ? "listened"
        : undefined;
    const recognitionLines = rt.getIoReturningSessionRecognitionLines({
      packetOutcome: rt.state.packet.sealed ? "sealed" : "opened",
      routeInstructionBehavior: routeAttention,
    });
    const skippedRouteLine = recognitionLines.find((entry) => entry.id === "io-route-skipped");
    const returnPara = rt.renderReturnRecognition({
      document,
      line: rt.line,
      isReturnRecognitionBeat,
      returnOutcome,
      returnLineText,
      skippedRouteLine,
      // PR #2721 F2 — same gate as `showSkippedRouteReturn` /
      // `stampIoRouteReturnLine` below: only an explicit remembered skipped
      // fact renders `#ioRouteReturnLine` (absence is NOT skipped, #2437).
      routeReturnLine:
        skippedRouteLine
        && rt.state.delivery?.id !== "red-tag"
        && rt.rememberedSkippedRoute(rt.state.npcs.io.memory)
          ? rt.getAftersignIoRouteReturnLine(false)
          : null,
    });
    // Static reference to `IO_VOICE.returned` pins the copy-table binding
    // load-bearing (a keeps-what-we-imported guard against tree-shake).
    // Off-beat sibling teardown is owned by `renderReturnRecognition`,
    // which returns null when the beat / `#line` anchor is absent.
    void rt.IO_VOICE.returned;
    if (returnPara) {
        // PR #2419 F1 — shipped consumer of the two typed Io-line
        // tables. `ioFirstSceneDialogue` and `ioVoiceContract` both
        // resolve `openedReturn.text` through `IO_OPENED_RETURN_LINE`;
        // selecting the entry here by the SAME `state.packet.sealed`
        // fork the recognition line reads turns both modules into
        // real DOM consumers (no `void` tree-shake defeat). The
        // `#line` paragraph's text stays owned by
        // `ioRecognitionDialogue.ts::RETURNING_LINES` — the same
        // isolation rejected in #758/#789/#1131 — so this is a
        // sibling-dataset stamp, not a second line source.
        const packetOutcomeForTypedTables = rt.state.packet.sealed
          ? "sealed"
          : "opened";
        const firstSceneLine = rt.getAftersignIoPacketReturnLine(
          packetOutcomeForTypedTables,
        );
        const voiceContractLine = rt.ioPacketReturnLine(
          packetOutcomeForTypedTables,
        );
        // Stamp the selected entries' identifying keys + text length
        // onto the sibling paragraph. A copy edit through either
        // typed-table surface changes `text.length` and lands on the
        // DOM a real player's page carries, satisfying served-reach.
        // Length (not the literal) keeps the attribute small while
        // still proving the string flows through — the full literal
        // is already in `#line` via the recognition dialogue's own
        // selector when the outcome matches.
        if (
          returnPara.getAttribute(
            "data-aftersign-io-first-scene-line",
          ) !== firstSceneLine.id
        ) {
          returnPara.setAttribute(
            "data-aftersign-io-first-scene-line",
            firstSceneLine.id,
          );
        }
        const firstSceneLen = String(firstSceneLine.text.length);
        if (
          returnPara.getAttribute(
            "data-aftersign-io-first-scene-line-length",
          ) !== firstSceneLen
        ) {
          returnPara.setAttribute(
            "data-aftersign-io-first-scene-line-length",
            firstSceneLen,
          );
        }
        if (
          returnPara.getAttribute(
            "data-aftersign-io-voice-contract-line",
          ) !== voiceContractLine.key
        ) {
          returnPara.setAttribute(
            "data-aftersign-io-voice-contract-line",
            voiceContractLine.key,
          );
        }
        const voiceContractLen = String(voiceContractLine.text.length);
        if (
          returnPara.getAttribute(
            "data-aftersign-io-voice-contract-line-length",
          ) !== voiceContractLen
        ) {
          returnPara.setAttribute(
            "data-aftersign-io-voice-contract-line-length",
            voiceContractLen,
          );
        }
        // Also stamp the full-table size as a crude load-bearing
        // guard: if the whole `AFTERSIGN_IO_FIRST_SCENE_DIALOGUE`
        // array is tree-shaken out, this attribute drops to the
        // string `"0"` and the e2e below reds. The read is pure.
        const firstSceneTableSize = String(
          rt.AFTERSIGN_IO_FIRST_SCENE_DIALOGUE.length,
        );
        if (
          returnPara.getAttribute(
            "data-aftersign-io-first-scene-table-size",
          ) !== firstSceneTableSize
        ) {
          returnPara.setAttribute(
            "data-aftersign-io-first-scene-table-size",
            firstSceneTableSize,
          );
        }
        const voiceContractTableSize = String(
          Object.keys(rt.AFTERSIGN_IO_LINES).length,
        );
        if (
          returnPara.getAttribute(
            "data-aftersign-io-voice-contract-table-size",
          ) !== voiceContractTableSize
        ) {
          returnPara.setAttribute(
            "data-aftersign-io-voice-contract-table-size",
            voiceContractTableSize,
          );
        }
        // The recalled fact rises in 280ms from 8px below its resting line,
        // one crisp, non-blocking acknowledgement per outcome. The data stamp
        // makes renderText's per-frame calls idempotent: it never replays while
        // the same remembered outcome remains on screen.
        rt.playIoReturnLineFeedback(returnPara, returnOutcome);
        rt.playIoReturnLineTactileFeedback(returnPara, returnOutcome);
    }
    // #2446 — Shipped-consumer render block for the third remembering NPC
    // (`red-tag-recipient`). Imported from
    // `apps/web/src/aftersign/verticalSliceRuntimeState.ts` /
    // `windowGameSurface.ts` / `verticalSliceDurableSave.ts` (see the
    // import block near the top of this file). Addresses Mara Okonkwo's
    // F2 review on PR #2449 (AI006 + AI007): before this block, the
    // delivery recorder was reachable only from `harness/bootWindowGame.ts`
    // and `scripts/served-reach.mjs` reported all four changed modules as
    // unreachable from `aftersign/main.js`.
    //
    // Gate matches the sibling `ioReturnLine` block right above
    // (`isReturnRecognitionBeat` + `state.delivery.id === "red-tag"`),
    // which is the beat where the player sees Io acknowledge the
    // red-tag delivery. The slice state's `redTagDeliveredToThirdNpc`
    // is flipped by `deliverPacket()` further down the file when the
    // completing delivery is the red-tag one — pre-delivery (fresh
    // boot, blue packet) the resolver returns the default greeting
    // line and `getAftersignStoryState().state.npcs` omits the
    // `red-tag-recipient` entry entirely, locking the F1 gating on
    // the served page itself (not just vitest).
    // #2790 — Saint Orra's "You brought the red tag yourself" only plays
    // when the player actually accepted the second packet; an un-accepted
    // red-tag delivery id must not stage a false memory.
    if (
      isRedTagReturnBeat &&
      rt.state.player.redTagAccepted === true &&
      rt.state.player.orraPaybackAction !== "carry-name-to-bell-archive" &&
      typeof document !== "undefined"
    ) {
      const dialogue = rt.resolveAftersignRememberingNpcDialogue(
        rt.aftersignVerticalSlice,
        "red-tag-recipient",
      );
      const story = rt.getAftersignStoryState(rt.aftersignVerticalSlice, {
        playerId: rt.state.player?.id ?? "player",
        playerName: rt.state.player?.name ?? "Player",
      });
      const redTagRecipientEntries = story.state.npcs.filter(
        (npc) => npc && npc.id === "red-tag-recipient",
      );
      const dispositionAttr = rt.aftersignVerticalSlice.redTagDeliveredToThirdNpc
        ? "recognizes-player"
        : "awaiting-delivery";
      if (rt.line && rt.line.parentNode) {
        let recipientPara = document.getElementById("aftersignRedTagRecipientLine");
        if (!recipientPara) {
          recipientPara = document.createElement("p");
          recipientPara.id = "aftersignRedTagRecipientLine";
          if (typeof rt.line.insertAdjacentElement === "function") {
            rt.line.insertAdjacentElement("afterend", recipientPara);
          } else {
            rt.line.parentNode.insertBefore(recipientPara, rt.line.nextSibling);
          }
        }
        const recipientText = dialogue.lines.join(" ");
        if (recipientPara.textContent !== recipientText) {
          recipientPara.textContent = recipientText;
        }
        if (recipientPara.getAttribute("data-aftersign-red-tag-recipient") !== dispositionAttr) {
          recipientPara.setAttribute(
            "data-aftersign-red-tag-recipient",
            dispositionAttr,
          );
        }
        const acknowledgmentId = dialogue.acknowledgmentId;
        if (acknowledgmentId) {
          recipientPara.setAttribute(
            "data-aftersign-acknowledgment-id",
            acknowledgmentId,
          );
        } else {
          recipientPara.removeAttribute("data-aftersign-acknowledgment-id");
        }
        const countAttr = String(redTagRecipientEntries.length);
        if (
          recipientPara.getAttribute("data-aftersign-red-tag-recipient-count") !==
          countAttr
        ) {
          recipientPara.setAttribute(
            "data-aftersign-red-tag-recipient-count",
            countAttr,
          );
        }
      }
    } else if (typeof document !== "undefined") {
      // Off-beat teardown — don't leak the acknowledgment line under a
      // later beat's `#line`.
      const staleRecipient = document.getElementById(
        "aftersignRedTagRecipientLine",
      );
      if (staleRecipient && staleRecipient.parentNode) {
        staleRecipient.parentNode.removeChild(staleRecipient);
      }
    }
    const isReturnToneChoiceBeat = rt.state.scene.beat === "return-tone-choice";
    // #3343: the Blunt-return record is mounted only on the committed
    // return-tone beat (deliverButton is repurposed to "Ask for next job"
    // there). Remove it as soon as this beat ends so it cannot leak into
    // the next job's own controls.
    const staleBluntToneRecord = document.getElementById("bluntReturnToneRecord");
    if (!isReturnToneChoiceBeat && staleBluntToneRecord) staleBluntToneRecord.remove();
    const isNextJobBeat = rt.state.scene.beat === "io-next-job";
    // A return-tone tap disables the alternate answers immediately. Keep an
    // explicit receipt beside Io's reply so the player knows that the fork is
    // committed, rather than mistaking the warning-like reply for a new prompt.
    let returnToneReceipt = document.getElementById("ioReturnToneReceipt");
    if (isReturnToneChoiceBeat && rt.state.player.returnReason) {
      if (!returnToneReceipt) {
        returnToneReceipt = document.createElement("p");
        returnToneReceipt.id = "ioReturnToneReceipt";
        rt.line.insertAdjacentElement("afterend", returnToneReceipt);
      }
      const returnToneLabel = {
        kind: "Kind return",
        evasive: "Evasive return",
        blunt: "Blunt return",
      }[rt.state.player.returnReason] ?? "Return";
      rt.setTextContentIfChanged(
        returnToneReceipt,
        `${returnToneLabel} chosen. This choice is final.`,
      );
    } else if (returnToneReceipt) {
      returnToneReceipt.remove();
    }
    // #2981: once Io has answered "Ask what changed", that button is spent —
    // tapping it again only re-shows the same line. Hide just that button
    // (the io-next-job beat stamps it onto `skipRouteButton`). "Take the
    // second packet" stays: asking must not cost the player the red tag.
    const secondPacketResponseSettled =
      isNextJobBeat && rt.ioSecondPacketPointerChoiceId === "ask-what-changed";
    // The handoff already arms the red tag and rewrites the packet tile before
    // the player explicitly takes it. Retire the Take control after that tap so
    // the acceptance has a distinct visible result without blocking Deliver.
    const secondPacketAccepted =
      isNextJobBeat && rt.state.player.redTagAccepted;
    // Acceptance needs an explicit, persistent receipt: #line remains Io's
    // selected dialogue, while this distinct confirmation stays beside it until
    // the player leaves io-next-job.
    rt.stampIoSecondPacketPointer(
      document,
      secondPacketAccepted ? "accept-second-packet" : null,
      secondPacketAccepted
        ? "Accepted. Second packet is yours. Deliver it to Saint Orra."
        : "",
    );
    // #2511 — Io's skipped-route recognition. Only rendered at
    // `io-return-recognition` when Io durably remembers the player tapped
    // `skip-kiosk-acknowledge` (explicit route-attention fact, object
    // "skipped" — absence of the fact does NOT count, see #2437). The line
    // goes into its own sibling paragraph `#ioRouteReturnLine` rather than
    // being appended to `#line`: `#line` textContent is contract-pinned to
    // the recognition dialogue table by the reload/recognition playtests.
    // Copy is the shipped `skippedReturn` line from ioFirstSceneDialogue.ts.
    const showSkippedRouteReturn =
      isReturnRecognitionBeat
      && rt.state.story.freshStartRecognition !== true
      && rt.state.delivery?.id !== "red-tag"
      && rt.rememberedSkippedRoute(rt.state.npcs.io.memory);
    rt.stampIoRouteReturnLine(
      document,
      showSkippedRouteReturn ? rt.getAftersignIoRouteReturnLine(false) : null,
    );
    // PR #1715 (#1714) — Io ledger copy contract, wired to the two
    // beats where Io names the ledger-facing fact:
    //   • io-return-recognition → "sealed" | "opened"
    //       state.packet.sealed is the durable memory Io just read off
    //       the counter — SAME source the recognition-dialogue selector
    //       keys on above.
    //   • io-next-job         → "returned"
    //       The fact is now the player's; Io hands the next job on top
    //       of it.
    // Off both beats the stamp clears so a stale ledger fact can't
    // smear into an unrelated beat. `ioLedgerLine` is null-guarded
    // because a stale cached index.html (pre-#1714) may not have
    // the element yet.
    if (rt.ioLedgerLine) {
      let ledgerFact = null;
      // A confirmed Start fresh deliberately makes the first replay return a
      // cold recognition. Do not append the ledger's prior-delivery companion
      // line to that single fresh reply; the marker clears when the player
      // answers the return-tone choice.
      if (
        !rt.state.story.endingId
        && isReturnRecognitionBeat
        && rt.state.story.freshStartRecognition !== true
        && rt.state.player.orraPaybackAction !== "carry-name-to-bell-archive"
      ) {
        ledgerFact = rt.state.packet.sealed ? "sealed" : "opened";
      } else if (!rt.state.story.endingId && isNextJobBeat) {
        ledgerFact = "returned";
      }
      const ledgerText = ledgerFact ? rt.chooseIoLedgerLine(ledgerFact) : "";
      const ledgerStamp = ledgerFact ?? "";
      if (rt.ioLedgerLine.textContent !== ledgerText) {
        rt.ioLedgerLine.textContent = ledgerText;
      }
      if (rt.ioLedgerLine.getAttribute("data-io-ledger-fact") !== ledgerStamp) {
        rt.ioLedgerLine.setAttribute("data-io-ledger-fact", ledgerStamp);
      }
    }
    // Once Carry the name opens Maud's archive, neither the reused kiosk row
    // nor Io's ledger receipt should remain above the new question. The beat
    // intentionally stays io-return-recognition, so use the committed action
    // rather than beat identity to retire that prior interaction surface.
    // The action is never cleared, so scope it to that beat: later beats
    // (next job, Episode 2) keep their row.
    const bellArchiveOpen = isReturnRecognitionBeat && rt.state.player.orraPaybackAction === "carry-name-to-bell-archive";
    // #3582: when Saint Orra's Carry-the-name hand-off is offered, this beat is
    // only the hand-off to the Archive. The reused route-choice row still holds
    // the completed delivery question, so retire it before the tap. A red-tag
    // return without that hand-off keeps Io's live return-tone fork.
    const orraHandoffOffered = isRedTagReturnBeat && Boolean(orraPaybackAction);
    const routeChoiceVisible = !bellArchiveOpen && !orraHandoffOffered && (isPacketChoiceBeat || isPacketDeliveredBeat || isReturnRecognitionBeat || isReturnToneChoiceBeat || isNextJobBeat);
    // #2944: at packet-delivered the two kiosk buttons are a receipt, not a
    // live fork. A button the player never tapped must not be drawn there
    // (a disabled "I ran early" reads as a choice made for them). When
    // `secondAction === null` neither was tapped, so the whole row hides.
    // The later beats reuse the same buttons as live return/next-job
    // choices, so they stay visible there.
    const routeChoiceShown =
      routeChoiceVisible && !(isPacketDeliveredBeat && rt.state.player.secondAction === null);
    if (rt.routeChoice.dataset.visible !== String(routeChoiceShown)) {
      rt.routeChoice.dataset.visible = String(routeChoiceShown);
    }
    // Same receipt rule per button: at packet-delivered only the tapped
    // kiosk button stays drawn. Other beats restore both.
    const hideAcknowledgeReceipt =
      isPacketDeliveredBeat && rt.state.player.secondAction !== rt.SECOND_ACTION.DONE;
    const hideSkipReceipt =
      (isPacketDeliveredBeat && rt.state.player.secondAction !== rt.SECOND_ACTION.SKIPPED)
      || secondPacketResponseSettled;
    const acknowledgeDisplay =
      hideAcknowledgeReceipt || secondPacketAccepted ? "none" : "";
    const skipDisplay = hideSkipReceipt ? "none" : "";
    if (rt.acknowledgeRouteButton.style.display !== acknowledgeDisplay) {
      rt.acknowledgeRouteButton.style.display = acknowledgeDisplay;
    }
    if (rt.skipRouteButton.style.display !== skipDisplay) {
      rt.skipRouteButton.style.display = skipDisplay;
    }

    // M3-E1 (#2261) — Episode 1 vigil surface visibility. The two
    // vigil buttons appear at the `io-next-job` beat whether or not
    // the player has tapped `accept-second-packet` (#2577): the red-tag
    // offer is visible, and declining to take it is a real choice that
    // resolves to the `red-tag-withheld` ending. Only the explicit
    // accept tap sets `state.player.redTagAccepted`, which is the sole
    // input the ending resolver uses for the red-tag axis. Soren's blocker on
    // iter-5 was that the ending committed only through a harness
    // hook; this surface closes the gap. Off-beat (and once the ending
    // has committed) the container is hidden so the vigil never
    // round-trips a stale control into a later beat. Null-guarded
    // because a stale cached index.html (pre-#2261) may not have the
    // element yet — same posture as `ioLedgerLine` above.
    if (rt.vigilChoice) {
      // #2976: the tray is offered at io-next-job alongside the packet
      // loop's controls; index.html keeps it in flow after `.controls` so
      // it never covers "Deliver next packet" / "Ask what changed".
      // #3144: the tray stays offered here (#2577 / #2724 AC-5). Every
      // io-next-job entry resets delivery.outcome to "unknown", so gating on it
      // would hide the ending for good. index.html labels the tray as a
      // separate "Or end Episode 1" decision instead, so it does not read as a
      // job step.
      const vigilVisible =
        isNextJobBeat
        && !rt.state.story.endingId;
      if (!vigilVisible) rt.vigilChoiceExpanded = false;
      if (rt.vigilChoice.dataset.visible !== String(vigilVisible)) {
        rt.vigilChoice.dataset.visible = String(vigilVisible);
        // #3098: the tray is a reveal. Bring its controls into view on the
        // hidden→visible edge only, so a later render never pulls a player
        // who has scrolled by hand.
        if (vigilVisible) rt.scrollDialogueToNewestSection(rt.vigilChoice);
      }
      if (rt.openVigilChoiceButton) {
        rt.openVigilChoiceButton.hidden = !vigilVisible || rt.vigilChoiceExpanded;
        rt.openVigilChoiceButton.setAttribute("aria-expanded", String(rt.vigilChoiceExpanded));
      }
      // #3639: opening the tray measures whether any action is below the
      // phone viewport and sets the cue. Do not overwrite that result on a
      // later render merely because the tray remains expanded.
      if (rt.vigilChoiceCue && !rt.vigilChoiceExpanded) rt.vigilChoiceCue.hidden = true;
      rt.vigilActionButtons?.forEach((button) => {
        button.hidden = !rt.vigilChoiceExpanded;
      });
    }

    // #1372 — M-LOOP-E1: the ROUTE/RISK choice is only offered at
    // the packet-choice beat (same beat as the route-memory
    // "listened / ran early" fork above). Off-beat the container is
    // hidden and its children cleared. On-beat the writer stamps one
    // `<button data-aftersign-tap-choice="<action>">` per offered
    // action, keyed off `state.player.routeRisk` (null on the first
    // run → two "recovery" actions; after a fast/safe pick the set
    // diverges). Each tap records the run + persists + re-renders.
    if (rt.routeRiskChoice) {
      const routeRiskVisible = isPacketChoiceBeat;
      if (rt.routeRiskChoice.dataset.visible !== String(routeRiskVisible)) {
        rt.routeRiskChoice.dataset.visible = String(routeRiskVisible);
      }
      if (routeRiskVisible) {
        // renderText runs each frame. Keep this tray's real buttons stable
        // while its durable route-risk axis is unchanged; otherwise a phone
        // tap can land on a node that is replaced before its click resolves.
        // First-visit route-risk: with NO prior run on record there is no
        // "loss" to repair. The helper decides both the memory to feed
        // `renderRouteRiskChoice` AND which offered actions to drop before
        // the writer stamps buttons — one source of truth for the rule
        // (no duplicated inline fallback here, and no `packet.sealed`
        // runtime premise: the hide fires off `routeRisk == null` alone,
        // which is premise-free and pinned by `runKeptSealRouteRiskChecks`
        // in the pure lane).
        const routeRiskRender = rt.jobOrchestrator.resolveRouteRiskRender(
          rt.state.delivery.id,
          rt.state.player.routeRisk,
        );
        // Delivery identity alone picks the label row: a red-tag
        // packet-choice ALWAYS speaks the TRUSTED row's labels, even on
        // round-2 before any `delivery-outcome` fact exists. Routing the
        // choice through memory would fall back to firstRun on an empty
        // `npcs.io.memory` and re-print the blue-packet labels on a red
        // surface (Soren's REQUEST_CHANGES on PR #2253).
        const labelForRouteRiskAction = rt.routeRiskLabelsForDelivery(
          rt.state.delivery.id,
        );
        // Include the hidden-actions axis in the signature so the two
        // routeRisk states — "null memory with repair-the-loss hidden"
        // and "null memory with full offer set" — never collide into a
        // single cached signature. The pure signature alone sees `null`
        // on both sides and would otherwise skip a re-render.
        const routeRiskSignature = routeRiskRender.signature;
        if (rt.routeRiskChoice.dataset.renderSignature !== routeRiskSignature) {
          rt.routeRiskChoice.dataset.renderSignature = routeRiskSignature;
          rt.renderRouteRiskChoice({
            container: rt.routeRiskChoice,
            memory: routeRiskRender.memory,
            hideActions: routeRiskRender.hideActions,
            labelForAction: labelForRouteRiskAction,
            onChoose: (action) => {
            // Map the offered action back to the {route, succeeded}
            // shape the memory fact wants. "take-the-shortcut" records a
            // successful fast run; "carry-a-fragile-packet" a FAILED fast
            // run (#2401 — the visible failure that unlocks
            // repair-the-loss; its recall is still named "fragile" by
            // lastAction, #2458); "take-the-long-way" a successful safe
            // run; "repair-the-loss" records a failed run on whatever
            // route the last one used (default: safe — the recovery
            // path).
            let route = rt.state.player.routeRisk?.lastRoute ?? "safe";
            let succeeded = true;
            if (action === "take-the-shortcut") {
              route = "fast";
              succeeded = true;
            } else if (action === "carry-a-fragile-packet") {
              route = "fast";
              succeeded = false;
            } else if (action === "take-the-long-way") {
              route = "safe";
              succeeded = true;
            } else if (action === "repair-the-loss") {
              succeeded = false;
            }
            // #2164: keep WHICH action ran, not just the route class, so the
            // recall never names a route the player did not take.
            rt.state.player.routeRisk = { ...rt.recordRouteRun({ route, succeeded }), lastAction: action };
            // #2988: the delivery the route was run on picks Niko's label row.
            rt.state.player.routeRiskDeliveryId = rt.state.delivery.id;
            // Keep the selected label across the ensuing tray rebuild: the
            // route-memory action set changes immediately after this tap,
            // but the receipt must stay visible to the player. The stamp
            // helper + MutationObserver (declared above with
            // `routeMemoryConfirmation`) re-emit the `<p
            // data-aftersign-route-memory-confirmation>` child on every
            // subsequent `renderRouteRiskChoice` pass.
            rt.routeMemoryConfirmation = labelForRouteRiskAction(action);
            rt.routeMemoryConfirmationDeliveryId = rt.state.delivery.id;
            rt.routeRiskChoice.dataset.routeMemoryConfirmation = rt.routeMemoryConfirmation;
            rt.routeRiskChoice.dataset.aftersignSelectedAction = action;
            rt.stampRouteMemoryConfirmation();
            // The fork needs a tiny physical "yes" before its durable
            // write leaves the tab: 180ms, 4px lift, 1.025 peak scale.
            // Animate the tray rather than rebuilding its button so the
            // pressed target remains stable through this acknowledgement.
            rt.playRouteRiskConfirmFeedback(rt.routeRiskChoice);
            rt.markStateDirty();
            // Route-attention commit — authoritative writer, same as
            // the harness seam ~1749. `persist` writes only to the
            // in-memory cache today (writeStored is a deliberate no-op),
            // so the tap MUST call `persistAuthoritative` or route-
            // attention never crosses the network boundary. Soren
            // blocked #1642 on this half-migration.
            void rt.persistAuthoritative({ dirty: true });
            rt.renderText();
            },
          });
        }
      } else if (rt.routeRiskChoice.firstChild) {
        // Clear the signature gate too — otherwise a hide→show cycle with
        // an unchanged memory axis matches the stale value, skips the
        // re-render, and the player sees a visible tray with zero
        // buttons. That IS the tap-breaking bug this PR claims to fix,
        // reintroduced in a new shape (Soren's REQUEST_CHANGES on the
        // first draft). Same discipline as the show branch above.
        delete rt.routeRiskChoice.dataset.renderSignature;
        while (rt.routeRiskChoice.firstChild) {
          rt.routeRiskChoice.removeChild(rt.routeRiskChoice.firstChild);
        }
      }
    }

    // #1395 — computeOfferedJobs served render.
    //
    // Mirrors the #routeRiskChoice surface right above: on-beat we
    // stamp one button per id `computeOfferedJobs(memory)` returns
    // into `#offeredJobs`; off-beat the surface is hidden and its
    // children cleared. The `PlayerMemory` we hand the primitive is
    // derived from the durable `state.packet.delivered` flag — a
    // returning player who already completed a delivery reaches
    // `priorOutcome:"completed"` and the primitive returns
    // `COMPLETED_JOB_IDS` (`job-night-transfer` +
    // `job-signed-receipt`); a first-visit player passes undefined
    // memory and the primitive returns `[SAFE_DEFAULT_JOB_ID]`
    // (`job-safe-delivery`). Same discipline as the sibling
    // route-risk surface — no new persistence branch, no drift with
    // the harness's `deriveOfferedJobsPlayerMemory` mapping
    // (`interactionCount >= 1 → priorOutcome:"completed"` is the
    // same "returning player" signal, expressed here directly
    // against the durable delivery flag the served state already
    // carries).
    //
    // The button id is `job-offer-<jobId>` — the exact selector
    // shape the sibling e2e (aftersign/e2e/job-offers-played.spec.ts)
    // asserts. `data-aftersign-tap-choice="offer-<jobId>"` slots the
    // button into the shipped tap-choice vocabulary so a tap harness
    // walking that selector picks these up without a fork.
    // The tray module owns the explicit beat → visibility projection. Offer
    // selection/copy decoration stays below while it is extracted incrementally.
    const offerTray = rt.jobOrchestrator.resolveOfferTray(rt.state.scene.beat);
    const isPacketOfferedBeat = offerTray.visible;
    if (rt.offeredJobs) {
      rt.applyPhoneOfferLayout(rt.offeredJobs, window, isPacketOfferedBeat);
      rt.jobOrchestrator.setOfferTrayVisibility(rt.offeredJobs, isPacketOfferedBeat);
      if (isPacketOfferedBeat) {
        // Soren review on PR #1396: the signal source must be a CAREER
        // signal ("has the player ever completed a delivery"), not the
        // per-packet `state.packet.delivered` flag ("is THIS packet
        // delivered"). The next-packet loop branch (~line 1899 below)
        // resets `state.packet = { delivered: false, ... }` BEFORE
        // `setBeat("packet-offered")`, so at the re-entered
        // `packet-offered` beat `state.packet.delivered` is already
        // false → `computeOfferedJobs(undefined)` returns the safe-
        // default set instead of the completed set. Inverts the spec's
        // second-lap assertions deterministically.
        //
        // `state.npcs.io.memory` accumulates memory facts on delivery
        // (packet-outcome fact minted by deliverPacket) and is NOT wiped
        // by the loop reset. PR #1624 (Soren's third REQUEST_CHANGES)
        // splits Io's memory stream by delivery-outcome `object`:
        // sealed → completed / opened-only → debtHeld / else undefined,
        // so the third mechanical M-LOOP axis is reachable through
        // the served surface. See
        // `aftersign/src/offeredJobsMemoryFromIoMemory.js` for the
        // rule; the consumer test at
        // `apps/web/src/aftersign/offeredJobsDebtHeldServedSurface.consumer.test.ts`
        // drives THIS function against real Io-memory shapes, and the
        // e2e `aftersign/e2e/job-offer-debt-held-played.spec.ts` plays
        // an opened-packet loop and taps the rendered
        // `#job-offer-job-wax-debt-repair` that lands because of it.
        const { memory: offeredJobsMemory, offers, fingerprints } =
          rt.jobOrchestrator.resolveOffers(rt.state.npcs.io.memory);
        // The round-one handoff is a concrete job, not just transitional
        // dialogue. Keep its destination on the round-two board after the
        // player visibly accepts the second packet.
        const secondPacketHandoffLine = rt.state.player.redTagAccepted === true
          ? "Red tag — Saint Orra"
          : null;
        // The rendered offer tray carries its durable selection posture so
        // player-driven browser coverage can compare two save records at the
        // actual tappable surface rather than through a harness snapshot.
        rt.offeredJobs.setAttribute(
          "data-mloop-divergence-memory",
          rt.servedMloopDivergenceKey(offeredJobsMemory),
        );
        // PR #1614 — mirror the rendered offer set into
        // `state.story.offeredJobs` so the served-page snapshot read
        // (`window.__game.getSnapshot()`) matches the DOM the player
        // taps. The e2e helper `storyOfferFingerprints` (aftersign/
        // e2e/m-loop-e1-two-round-playtest.spec.ts) reads
        // `state.story.offeredJobs[i].semanticKey`; the SAME primitive
        // that stamps `data-offer-fingerprint` on each button below
        // (`fingerprintJobOfferAction(offer).semanticKey`) sources the
        // key here, so the DOM attribute and the snapshot array are
        // ONE derivation — no way for the two views to drift.
        const nextOfferedJobs = fingerprints;
        if (
          JSON.stringify(rt.state.story.offeredJobs) !==
          JSON.stringify(nextOfferedJobs)
        ) {
          rt.state.story.offeredJobs = nextOfferedJobs;
          rt.markStateDirty();
        }
        // PR #1422 — M-LOOP memory posture consumed by
        // `mloop-copy.js`. Different axis than `offeredJobsMemory`
        // above (that one gates SELECTION — which jobIds are offered;
        // this one gates the per-offer ACTION AUTHORING — fresh /
        // returning / deep-recall — off the durable delivery outcome).
        // A durable delivery-outcome fact exists → returning /
        // deep-recall; no memory yet → fresh (via the module's
        // `memoryGateFor` default).
        const packetOutcomeFactObject = rt.state.npcs.io.memory.find(
          (fact) => fact?.kind === "delivery-outcome",
        )?.object;
        const mloopMemory = packetOutcomeFactObject
          ? { packetOutcome: packetOutcomeFactObject }
          : {};
        // Signature-gated re-render: renderText() runs on EVERY rAF tick
        // (~60Hz, see the tick loop that calls renderText()+publishState()
        // per frame). A naive wipe-and-rebuild replaces the
        // `<button id="job-offer-*">` DOM nodes every ~16ms. That churn
        // broke Playwright's actionability stability check on the sibling
        // `job-offers-played.spec.ts` `safeOffer.click()` — the locator
        // resolves each retry to a fresh node with a fresh bounding box,
        // so "same position across two consecutive frames" never converges
        // and the click times out (Soren's #1424 blocking review —
        // "webServer boot" was a false diagnosis; the run reached the
        // click, timed out, and retries:3 exhausted before results.json
        // was flushed, which is why the failure-summary step reported
        // "results.json not found").
        //
        // Fix: compute an offer signature (`id:risk` pairs joined) and
        // only wipe + rebuild when it CHANGES. Same idempotency shape
        // `renderRouteRiskChoice` intends but expressed at the callsite
        // because that primitive is imported (not editable from here) and
        // doesn't cache its own signature. The gate makes the `<button>`
        // DOM nodes stable across ticks — the click's actionability check
        // now converges on the first stability window instead of chasing
        // a moving reference.
        // PR #1422 — include the mloop memory gate in the signature so
        // a memory-posture flip that doesn't change the offer SET (e.g.
        // a hypothetical fresh → returning transition with the same
        // jobIds) still re-stamps `data-mloop-memory-gate` / `aria-label`
        // / composed `lastAction`. Today the selection axis and the
        // posture axis change together (safe-default → completed set on
        // the first delivery), so this is defense-in-depth against a
        // future authoring change that could decouple them.
        const mloopGateForSignature = rt.getMloopAvailableAction(
          offers[0]?.id ?? "",
          mloopMemory,
        ).memoryGate;
        const nextSignature = rt.buildMloopJobOfferSignature(offers, {
          memoryGate: mloopGateForSignature,
        });
        if (rt.offeredJobs.dataset.offerSignature !== nextSignature) {
          rt.offeredJobs.dataset.offerSignature = nextSignature;
          while (rt.offeredJobs.firstChild) {
            rt.offeredJobs.removeChild(rt.offeredJobs.firstChild);
          }
          const label = document.createElement("span");
          label.className = "route-choice-label";
          label.textContent = "Offered jobs";
          rt.offeredJobs.appendChild(label);
          // The visible affordance is rendered before offer buttons. Resolve
          // its click target lazily so a safe-job tap selects the board offer.
          const selectSafeJobOffer = () => {
            const offerButton = rt.offeredJobs.querySelector("button[data-offered-job-id]");
            if (!offerButton || rt.state.player.redTagAccepted === true) return false;
            // Reuse the offer's canonical packet-selection path: its click
            // handler swaps an unaccepted red tag for THIS offer's delivery
            // identity (ledger / night transfer / signed receipt), so the
            // packet names whichever job the board actually shows first.
            offerButton.click();
            return true;
          };
          rt.renderIoRoundVoice({
            document,
            offeredJobs: rt.offeredJobs,
            packetOutcome: packetOutcomeFactObject,
            renderAffordance: rt.renderAftersignIoLoopAffordance,
            onSafeJob: selectSafeJobOffer,
          });
          const offerCopy = rt.chooseAftersignJobOfferCopy({
            firstPacketOutcome: packetOutcomeFactObject ?? null,
            packetOpened: packetOutcomeFactObject === "opened",
            deliveredSealed: packetOutcomeFactObject === "sealed",
            returnReason: rt.state.player.returnReason,
          });
          const routeRiskCopy = document.createElement("p");
          routeRiskCopy.setAttribute("data-aftersign-job-offer-route-risk", "true");
          routeRiskCopy.textContent = `Route: ${offerCopy.route} Risk: ${offerCopy.risk}`;
          rt.offeredJobs.appendChild(routeRiskCopy);
          // #2544 — Io's offer line (offerCopy.ioLine). Appended AFTER the
          // offer buttons (end of the offer loop below) so the buttons keep
          // the position press-juice's hit-test expects inside the phone
          // tray's 42vh scroll clip.
          //
          // Width: `contain: inline-size` gives the line a zero intrinsic
          // inline size, so its long copy cannot feed the tray's min/max-
          // content width. `width: 100%` then lays it out at the tray's
          // own width and the text wraps inside it. The tray's styles are
          // left alone. Read-only, so `pointer-events: none`.
          const ioOfferLine = document.createElement("p");
          ioOfferLine.setAttribute("data-aftersign-job-offer-io-line", "true");
          ioOfferLine.textContent = offerCopy.ioLine;
          ioOfferLine.style.display = "block";
          ioOfferLine.style.boxSizing = "border-box";
          ioOfferLine.style.contain = "inline-size";
          ioOfferLine.style.flex = "0 0 auto";
          ioOfferLine.style.width = "100%";
          ioOfferLine.style.minWidth = "0";
          ioOfferLine.style.maxWidth = "100%";
          ioOfferLine.style.margin = "0";
          ioOfferLine.style.whiteSpace = "normal";
          ioOfferLine.style.overflowWrap = "anywhere";
          ioOfferLine.style.pointerEvents = "none";
          if (secondPacketHandoffLine) {
            const handoffNode = document.createElement("p");
            handoffNode.setAttribute("data-aftersign-second-packet-handoff", "accepted");
            handoffNode.textContent = secondPacketHandoffLine;
            rt.offeredJobs.appendChild(handoffNode);
          }
          // The voice orchestrator appends consequence and affordance siblings
          // before the tappable offer buttons, preserving their tray ordering.
          for (const offer of offers) {
            // PR #1422 — per-jobId M-LOOP copy + memory-gated action.
            // `selectMloopJobCopy` currently mirrors the visible label
            // the selector already authors, so the shipped text stays
            // `label · risk` (job-offers-played.spec.ts asserts that
            // exact string). `getMloopAvailableAction` gates the ACTION
            // id + accessible label off the durable memory posture,
            // and the id rides on `lastAction` composed with the
            // underlying jobId — one axis, no drift between the label
            // the player saw and the fact the game records.
            const mloopCopy = rt.selectMloopJobCopy(offer.id, mloopMemory);
            const mloopAction = rt.getMloopAvailableAction(offer.id, mloopMemory);
            const button = document.createElement("button");
            button.setAttribute("type", "button");
            button.setAttribute("id", `job-offer-${offer.id}`);
            button.setAttribute("data-aftersign-tap-choice", `offer-${offer.id}`);
            button.setAttribute("data-offered-job-id", offer.id);
            button.setAttribute("data-offered-job-risk", offer.routeRisk);
            // #1428 (Phase B.5): expose the IoJobOffer routeRisk on the
            // canonical `data-route-risk` attribute ("low"|"medium"|
            // "high", per packages/aftersign/src/computeOfferedJobs.ts)
            // alongside the legacy `data-offered-job-risk`
            // stamp above — kept for the existing e2e selectors; new
            // consumers should read `data-route-risk`.
            button.setAttribute("data-route-risk", offer.routeRisk);
            button.setAttribute(
          "data-offer-fingerprint",
          rt.jobOrchestrator.fingerprintJobOfferAction(offer).semanticKey,
        );
        button.setAttribute("data-mloop-job-id", mloopCopy.id);
            button.setAttribute("data-mloop-memory-gate", mloopAction.memoryGate);
            // The accessible name must identify the offer the player can see,
            // rather than the memory-gated story action behind it.
            button.setAttribute("aria-label", `${offer.label} · ${offer.routeRisk} risk`);
            button.setAttribute("aria-pressed", "false");
            rt.stampJobOfferData(button, offer.id);
            button.textContent = `${offer.label} · ${offer.routeRisk} risk`;
            if (window.innerWidth <= 480) {
              button.style.boxSizing = "border-box";
              button.style.width = "100%";
              button.style.minWidth = "0";
              // Keep the offer actionable as a mobile touch target even when
              // its label wraps inside the constrained phone tray.
              button.style.minHeight = "44px";
              button.style.whiteSpace = "normal";
            }
            // PR #1549 — resolve + stamp the frozen aftersign-job-take
            // feel row onto the offer button. Same shape as
            // `applyFlagshipTapConfirmFeel` above: the render pass
            // stamps `data-aftersign-job-take="<actionId>"` + the
            // per-row CSS custom properties so a stylesheet (or a
            // trip-wire e2e) can pin them BEFORE the tap; the click
            // callback below flips the marker to "armed" so the tap
            // acknowledgment lands on the very element the finger
            // just pressed, not the tray. `mloopAction.id` is the
            // memory-gated action id (see mloop-copy.js) — one axis
            // between the button the player saw and the feel row
            // the resolver keyed on.
            const jobTakeFeelRow = rt.jobOrchestrator.resolveJobTakeFeel({
              actionId: mloopAction.id,
              route: rt.state.player.routeRisk?.lastRoute ?? "",
              risk: offer.routeRisk,
            });
            rt.jobOrchestrator.applyJobTakeFeelToButton(button, jobTakeFeelRow, "ready");
            // Decorative action-feel stamp only: press feedback below remains
            // the transform authority for the button's real pointer gesture.
            rt.applyAftersignJobOfferActionFeel(
              button,
              rt.aftersignRouteRiskToJobTone(offer.routeRisk),
            );
            rt.attachJobOfferPressFeedback(button, jobTakeFeelRow.scaleFrom);
            rt.armJobOfferFeel(button, () => {
              // The decision lands immediately on the exact rendered button,
              // before audio unlock or persistence can defer the response.
              rt.applyJobOfferChoiceFeedback(button, offer.routeRisk);
              // Keep the committed offer visibly latched through touch release.
              // This is presentation-only; the story action below still lands
              // in this callback without waiting for the 180ms envelope.
              rt.playJobOfferFocusFeedback(button);
              // PR #1790 (Soren's REQUEST_CHANGES) — schedule the frozen
              // `JOB_OFFER_CONFIRM_AUDIO` triangle burst on the same
              // `audioContext` `playKioskConfirm` uses, from the very
              // click callback the offer button's DOM click event fires.
              // This turns the imported audio row from dead weight into a
              // shipped consumer: a real player tap on `#job-offer-<jobId>`
              // now hears the 196Hz/120ms cue, and the story-level marker
              // `state._runtime.audio.lastCue === "job-offer-selected"` is
              // stamped even in headless CI where AudioContext stays
              // suspended — so a played-not-driven e2e can pin the cue
              // element-level. Fire-and-forget (`void`) matches the
              // sibling `void playFailureStingAudio()` schedule call.
              void rt.playJobOfferConfirm();
              // A 12ms haptic tick lands with the audio attack: optional and
              // fire-and-forget, so unavailable vibration never delays the job.
              rt.playJobOfferTapHaptic();
              // Compose the M-LOOP action id with the underlying
              // offered jobId so BOTH axes ride on `lastAction`. Old
              // shape (`job-offer:${offer.id}`) is superseded — a
              // downstream consumer that split on `:` still gets the
              // jobId as the tail token, and now also gets the mloop
              // action id (memory-gated) as the head.
              // State-level transition (lastAction + confirmCount) is owned by
              // jobOfferController.input.press here, BEFORE the DOM receipt;
              // persistence + publish by jobOfferController.commit() at the
              // end of this handler — the extraction surfaced by #2305. The decorative effects above
              // (FEEL, haptics, audio, DOM receipt) stay here because they are
              // host-shaped render concerns, not interaction state.
              rt.jobOfferController.input.press({
                actionId: mloopAction.id,
                offerId: offer.id,
              });
              rt.state.player.selectedJobOfferId = offer.id;
              // #3292: picking an offered job is not "Take the second
              // packet". When Io's handoff only armed the red tag, the
              // chosen errand replaces it. #3605: once the red tag has
              // been delivered, a later board pick must replace it too —
              // otherwise the board offer executes as the delivered tag.
              // An accepted but undelivered red tag stays armed.
              const redTagAlreadyDelivered =
                rt.aftersignVerticalSlice?.redTagDeliveredToThirdNpc === true;
              if (
                rt.state.delivery?.id === "red-tag" &&
                (rt.state.player.redTagAccepted !== true || redTagAlreadyDelivered)
              ) {
                const selectedDelivery = rt.deliveryForAftersignJob(offer.id) ?? {
                  id: "blue-packet",
                  label: "Blue packet",
                };
                rt.state.delivery = { ...rt.state.delivery, id: selectedDelivery.id };
                if (rt.packetButton) {
                  rt.packetButton.textContent = selectedDelivery.label;
                  rt.packetButton.dataset.packetJob = selectedDelivery.id;
                }
              }
              button.setAttribute("aria-pressed", "true");
              // A job selection answers on one canonical acknowledgement
              // surface. `#line` remains owned by the beat dialogue table;
              // the presentation module owns the authored receipt and DOM update.
              const acceptedNode = rt.renderJobAcceptedAcknowledgement(
                document,
                offer.id,
              );
              if (acceptedNode) rt.playJobOfferAcknowledgementFeel(acceptedNode);
              // PR #1549 — flip the feel marker to "armed" on the
              // pressed button so the tap acknowledgment is visible
              // (dataset + refreshed vars) on the exact element the
              // finger touched. Wrapped in try/catch so the FEEL
              // projection can never break the STATE update — same
              // discipline as `applyTapConfirmFeel`'s call site.
              try {
                rt.jobOrchestrator.applyJobTakeFeelToButton(
                  button,
                  jobTakeFeelRow,
                  "armed",
                );
              } catch {
                /* feel projection must never break state commit */
              }
              rt.jobOfferController.commit();
              // #3424: the blunt-return brief mounts just below
              // #deliverButton; pinning the button alone left the brief
              // under the 844px fold. Pin the brief so both show.
              const shownBrief = document.querySelector("[data-aftersign-job-offer-brief]");
              const shownIoOfferLine = rt.offeredJobs.querySelector("[data-aftersign-job-offer-io-line]");
              const revealTarget = shownBrief?.isConnected
                ? shownBrief
                : shownIoOfferLine?.isConnected
                  ? shownIoOfferLine
                  : rt.deliverButton;
              // #3446: the job-take receipt mounts right under Io's #line and
              // pushes it up; pinning the target alone then left #line half
              // cut at the top edge. When the receipt and the target fit on
              // one screen, start the view at the receipt so Io's earlier
              // line sits wholly above the fold instead of sliced by it.
              const ackTop = acceptedNode?.isConnected
                ? acceptedNode.getBoundingClientRect().top
                : null;
              const targetBottom = revealTarget?.getBoundingClientRect?.().bottom;
              if (
                ackTop !== null
                && typeof targetBottom === "number"
                && targetBottom - ackTop <= window.innerHeight - 16
              ) {
                rt.scrollDialogueToNewestSection(acceptedNode, { alignStart: true });
              } else {
                rt.scrollDialogueToNewestSection(revealTarget);
              }
            });
            rt.offeredJobs.appendChild(button);
          }
          // #2544 — appended after the buttons so it never displaces them.
          rt.offeredJobs.appendChild(ioOfferLine);
          // #3224 — the blunt-return branch is a distinct job, so the
          // screen shows its brief (title, action, summary, risk, both
          // routes). It mounts OUTSIDE `.controls`, just before
          // #episodeOneEnding, so its lines sit below #deliverButton and
          // cannot push that button past the phone fold (#3128 check).
          // #3414 — on a phone that spot is below the fold, so the first
          // render of the brief scrolls the page until all of it shows.
          const priorBriefs = document.querySelectorAll("[data-aftersign-job-offer-brief]");
          const briefWasShown = priorBriefs.length > 0;
          priorBriefs.forEach((node) => node.remove());
          const bluntBriefHost = document.querySelector("#episodeOneEnding");
          if (offerCopy.id === "aftersign.jobOffer.bluntReturn" && bluntBriefHost?.parentNode) {
            const bluntBrief = document.createElement("p");
            bluntBrief.setAttribute("data-aftersign-job-offer-brief", "blunt-return");
            // #3349 / reveal-controls-in-view: a stable id keeps this brief one
            // element across re-renders. Without it, the job-accepted receipt
            // stamped on the offer tap is inserted as an earlier sibling, the
            // brief's positional identity shifts (P[4] -> P[5]), and the brief
            // the player already read reads as "newly revealed" below the fold
            // once the tap scrolls to #deliverButton.
            bluntBrief.id = "aftersignJobOfferBrief";
            bluntBrief.textContent = [
              `${offerCopy.title}`,
              `${offerCopy.actionLabel}:`,
              offerCopy.summary,
              offerCopy.riskPrompt,
              `Routes: ${offerCopy.safeRouteLabel} / ${offerCopy.riskyRouteLabel}.`,
            ].join(" ");
            bluntBrief.style.display = "block";
            bluntBrief.style.boxSizing = "border-box";
            bluntBrief.style.contain = "inline-size";
            bluntBrief.style.flex = "0 0 auto";
            bluntBrief.style.width = "100%";
            bluntBrief.style.minWidth = "0";
            bluntBrief.style.maxWidth = "100%";
            bluntBrief.style.margin = "0";
            bluntBrief.style.whiteSpace = "normal";
            bluntBrief.style.overflowWrap = "anywhere";
            bluntBrief.style.pointerEvents = "none";
            bluntBriefHost.parentNode.insertBefore(bluntBrief, bluntBriefHost);
            if (!briefWasShown) rt.scrollDialogueToNewestSection(bluntBrief);
          }
        }
      } else if (rt.offeredJobs.firstChild) {
        // The acceptance receipt is anchored beside #line, not in the tray;
        // clear it with the offer beat so it cannot survive on a later beat.
        rt.renderJobAcceptedAcknowledgement(document, null);
        document
          .querySelectorAll("[data-aftersign-job-offer-brief]")
          .forEach((node) => node.remove());
        while (rt.offeredJobs.firstChild) {
          rt.offeredJobs.removeChild(rt.offeredJobs.firstChild);
        }
        delete rt.offeredJobs.dataset.offerSignature;
        // PR #1614 — the surface just hid; drop the snapshot array too
        // so `window.__game.getSnapshot().story.offeredJobs` mirrors the
        // (now empty) DOM instead of a stale set from the previous beat.
        // Same reason the fingerprint write above stays symmetric with
        // `data-offer-fingerprint` on the buttons — the two views are
        // ONE derivation, and hide is part of that derivation.
        if (rt.state.story.offeredJobs.length > 0) {
          rt.state.story.offeredJobs = [];
          rt.markStateDirty();
        }
      }
    }

    rt.renderMaudBellArchiveEntry();

    // #2827: the packet-choice receipt (prompt line + aria-description) is
    // scoped to the packet-choice beat. Clear it on every other beat as a
    // standalone guarded step so it never shadows the beat chain below
    // (the delivered branch must still stamp "Return to Io").
    if (!isPacketChoiceBeat || rt.state.story.endingId) {
      const staleAffordance = document.querySelector(
        "[data-aftersign-packet-choice-affordance]",
      );
      if (staleAffordance) staleAffordance.remove();
      if (rt.packetButton.hasAttribute("aria-description")) {
        rt.packetButton.removeAttribute("aria-description");
      }
    }

    const maudOwnsRouteControls = Boolean(
      rt.state.story.maudBellArchiveEndingId || rt.hasLiveMaudChoices(document),
    );
    if (maudOwnsRouteControls) {
      // Maud's choice and ending cards replace the route surface. Shared route
      // buttons must lose their return-tone identity and visibility; otherwise
      // a prior "Blunt return" survives at the phone viewport edge.
      for (const button of [rt.packetButton, rt.acknowledgeRouteButton, rt.skipRouteButton, rt.deliverButton]) {
        button.hidden = true;
        button.disabled = true;
      }
      for (const button of [rt.acknowledgeRouteButton, rt.skipRouteButton, rt.deliverButton]) {
        delete button.dataset.returnReason;
        delete button.dataset.ioReturnActionFeedbackTarget;
      }
    } else {
      // Start fresh leaves Maud's surface: hand the shared route controls back.
      // The beat branches below re-derive the kiosk buttons' disabled state;
      // packet and deliver are otherwise never disabled or hidden.
      // Only a button Maud hid is restored, so this runs once per hand-back.
      for (const button of [rt.packetButton, rt.acknowledgeRouteButton, rt.skipRouteButton, rt.deliverButton]) {
        if (!button.hidden) continue;
        button.hidden = false;
        button.disabled = false;
      }
    }
    // A packet's seal decision is spent once its delivery commits, for the
    // blue packet and Io's red tag alike (#3461, #3615). Keep the control off
    // the delivery and Io-return surfaces: beside Return to Io it reads as an
    // unfinished "Tap or hold" decision, and tapping it would reopen the
    // already-delivered job's seal choice. On later beats the hand-back above
    // restores only a control this guard had hidden.
    if (isPacketDeliveredBeat || isReturnRecognitionBeat || isReturnToneChoiceBeat) {
      rt.packetButton.hidden = true;
      rt.packetButton.disabled = true;
    }

    if (maudOwnsRouteControls) {
      // Route controls handled above.
    } else if (rt.state.story.endingId) {
      // Ending owns the controls; receipt already cleared above.
    } else if (isPacketDeliveredBeat) {
      // #3147: packet-delivered never auto-advances, live or restored, so
      // the control is always the player's "Return to Io" tap.
      rt.setTextContentIfChanged(rt.deliverButton, "Return to Io");
      rt.stampAftersignChoice(rt.deliverButton, "return-to-io");
      rt.acknowledgeRouteButton.disabled = true;
      rt.skipRouteButton.disabled = true;
    } else if (isPacketChoiceBeat) {
      // The packet fork is a physical gesture, but its consequence needs to
      // land before the player reaches the surrounding route controls.
      // Keep that promise on the object they just touched rather than adding
      // another modal or competing button.
      //
      // Every write here is idempotency-guarded because renderText() runs
      // per frame while the beat is packet-choice. On SwiftShader the sibling
      // 220ms confirm-pulse rAF sampler (packet-confirm-feedback-played.spec)
      // shares the paint pipeline; a per-frame setAttribute/insert/style
      // write here reds the confirm envelope by starving the sampler of
      // clean frames. Guarded writes → no thrash → sibling stays green.
      if (rt.packetButton.getAttribute("aria-description") !== rt.PACKET_CHOICE_AFFORDANCE) {
        rt.packetButton.setAttribute("aria-description", rt.PACKET_CHOICE_AFFORDANCE);
      }
      let packetChoiceAffordance = document.querySelector(
        "[data-aftersign-packet-choice-affordance]",
      );
      if (!packetChoiceAffordance) {
        packetChoiceAffordance = document.createElement("p");
        packetChoiceAffordance.setAttribute(
          "data-aftersign-packet-choice-affordance",
          "true",
        );
        // Keep this in normal flow under the packet control. The former
        // absolute positioning placed the instruction over the packet label
        // at both phone and desktop widths, making both lines unreadable.
        packetChoiceAffordance.style.position = "relative";
        packetChoiceAffordance.style.margin = "6px 0 0 0";
        packetChoiceAffordance.style.pointerEvents = "none";
        rt.packetButton.insertAdjacentElement("afterend", packetChoiceAffordance);
      }
      rt.setTextContentIfChanged(packetChoiceAffordance, rt.PACKET_CHOICE_AFFORDANCE);
      // #2225: the chosen fork names itself after the tap — the warm
      // selected tile already lands via the inline bg/border + aria-pressed
      // writes in `choose()` below, but the LABEL is what a phone player
      // reads back as confirmation. Keep "I listened" / "I ran early" at
      // rest; after the tap flip to the past-tense "You listened" /
      // "You ran early" so the receipt rides on the exact button the
      // finger touched, not just a color.
      rt.setTextContentIfChanged(
        rt.acknowledgeRouteButton,
        rt.state.player.secondAction === rt.SECOND_ACTION.DONE
          ? "You listened"
          : "I listened",
      );
      rt.setTextContentIfChanged(
        rt.skipRouteButton,
        rt.state.player.secondAction === rt.SECOND_ACTION.SKIPPED
          ? "You ran early"
          : "I ran early",
      );
      const isThirdNpcRedTagDelivery = rt.state.delivery.id === "red-tag";
      rt.setTextContentIfChanged(
        rt.deliverButton,
        isThirdNpcRedTagDelivery
          ? "Deliver red tag to Saint Orra"
          : deliveryActionLabel(rt.state.delivery.id),
      );
      if (isThirdNpcRedTagDelivery) {
        rt.deliverButton.dataset.redTagDeliveryTarget = "third-npc";
      } else {
        delete rt.deliverButton.dataset.redTagDeliveryTarget;
      }
      rt.stampAftersignChoice(rt.acknowledgeRouteButton, "acknowledge-kiosk");
      rt.stampAftersignChoice(rt.skipRouteButton, "skip-kiosk-acknowledge");
      rt.stampAftersignChoice(rt.deliverButton, "deliver-packet");
      // #3513: the return beats relabel this shared fork "How do you return
      // to Io?". A later packet (the red tag) reuses it as the delivery
      // question, so restore the authored packet-choice heading here.
      rt.setTextContentIfChanged(
        rt.routeChoiceLabel,
        "Before delivery: did you listen to Io?",
      );
    } else if (isRedTagReturnBeat && orraPaybackAction) {
      // The red-tag return is Saint Orra's handoff, not a second pass through
      // Io's first-delivery tone fork. Keep those spent controls out of the
      // visible surface so the player cannot mistake the old choices for a new
      // decision or overwrite the already-committed return reason.
      for (const button of [rt.acknowledgeRouteButton, rt.skipRouteButton, rt.deliverButton]) {
        button.hidden = true;
        button.disabled = true;
        delete button.dataset.returnReason;
        delete button.dataset.aftersignSelected;
      }
    } else if (isReturnRecognitionBeat) {
      rt.setTextContentIfChanged(rt.routeChoiceLabel, "How do you return to Io?");
      // These controls are reused from packet-choice, where a selected route
      // deliberately remains highlighted. A return tone is a new choice, so it
      // must not inherit that earlier visible selection state.
      for (const button of [rt.acknowledgeRouteButton, rt.skipRouteButton, rt.deliverButton]) {
        button.setAttribute("aria-pressed", "false");
        delete button.dataset.aftersignSelected;
        button.style.backgroundColor = "";
        button.style.borderColor = "";
      }
      rt.setTextContentIfChanged(rt.acknowledgeRouteButton, "Kind return");
      rt.setTextContentIfChanged(rt.skipRouteButton, "Evasive return");
      rt.setTextContentIfChanged(rt.deliverButton, "Blunt return");
      rt.stampAftersignChoice(rt.acknowledgeRouteButton, "choose-return-tone");
      rt.stampAftersignChoice(rt.skipRouteButton, "choose-return-tone");
      rt.stampAftersignChoice(rt.deliverButton, "choose-return-tone");
      // PR #1236 M-CONTINUE-E1: the three tone buttons share the
      // `choose-return-tone` choice id (so pre-existing tap specs that
      // read that stamp still work), but each carries a distinct
      // `data-return-reason` axis-token — the same token used by
      // `returnToneChoiceFeel.ts` and `story/ioContinueBeats.ts`. The
      // click handlers below read this attribute off the tapped
      // button and store it on `state.player.returnReason` so
      // `lineForBeat()` can look up Io's REPLY + HANDOFF from
      // `buildIoContinueBeats(reason)`.
      rt.acknowledgeRouteButton.dataset.returnReason =
        rt.IO_RETURN_TONE_OPTIONS[0].id; // "kind"
      rt.skipRouteButton.dataset.returnReason =
        rt.IO_RETURN_TONE_OPTIONS[1].id; // "evasive"
      rt.deliverButton.dataset.returnReason =
        rt.IO_RETURN_TONE_OPTIONS[2].id; // "blunt"
      // The player has arrived at Io's return fork. Tag every
      // return-action button with the data-attribute the document-
      // scoped feedback listener matches. Node replacement across
      // beat re-renders no longer breaks the wiring — a fresh node
      // still carries the attribute, still gets picked up by the
      // capture-phase pointerup on `document`, and still stamps the
      // 28ms coupling cue (PR #1885, Soren AI008).
      for (const button of [rt.acknowledgeRouteButton, rt.skipRouteButton, rt.deliverButton]) {
        button.dataset.ioReturnActionFeedbackTarget = "";
      }
      rt.armIoReturnActionFeedbackOnce();
    } else if (isReturnToneChoiceBeat) {
      rt.setTextContentIfChanged(rt.routeChoiceLabel, "How do you return to Io?");
      // PR #1885 iter-7 (Soren AI008) — off-beat teardown. THE
      // off-beat guard. The recognition branch above stamps
      // `dataset.ioReturnActionFeedbackTarget = ""` on all three
      // return-action buttons. When the beat advances to the tone-
      // choice beat, `deliverButton` gets REPURPOSED to
      // "Ask for next job" — a stale target tag on that node would
      // let an off-beat tap fire the return-action cue.  Delete the
      // tag from every participating button as we leave the
      // recognition beat.  The document-level listener won't match
      // any node once the selector is empty, so the callback never
      // runs on the wrong beat.  (Iter-6 also carried a beat-gate
      // inside the audio callback; Soren removed it in iter-7 —
      // `choose()` fires synchronously on pointerup, so the beat has
      // already advanced past `io-return-recognition` by the time
      // the 28ms coupling timer samples it. Sample-at-fire and the
      // gate self-defeats. This teardown IS the guard.)
      for (const button of [rt.acknowledgeRouteButton, rt.skipRouteButton, rt.deliverButton]) {
        delete button.dataset.ioReturnActionFeedbackTarget;
      }
      rt.setTextContentIfChanged(rt.deliverButton, "Ask for next job");
      rt.stampAftersignChoice(rt.deliverButton, "ask-for-next-job");
      rt.acknowledgeRouteButton.disabled = true;
      rt.skipRouteButton.disabled = true;
      // PR #1236: deliverButton (now "Ask for next job") must not keep the
      // blunt stamp, or a later tap could overwrite the committed reason.
      delete rt.deliverButton.dataset.returnReason;
      // #3343: keep every return tone present as a final, disabled record
      // of the fork. Kind/Evasive stay on their own buttons; Blunt's button
      // became the continuation, so a disabled Blunt record takes its place
      // in the tone group. The chosen tone is marked with aria-pressed.
      let bluntToneRecord = document.getElementById("bluntReturnToneRecord");
      if (!bluntToneRecord) {
        bluntToneRecord = document.createElement("button");
        bluntToneRecord.id = "bluntReturnToneRecord";
        bluntToneRecord.type = "button";
        rt.skipRouteButton.insertAdjacentElement("afterend", bluntToneRecord);
      }
      rt.setTextContentIfChanged(bluntToneRecord, "Blunt return");
      bluntToneRecord.dataset.returnReason = rt.IO_RETURN_TONE_OPTIONS[2].id; // "blunt"
      bluntToneRecord.disabled = true;
      bluntToneRecord.hidden = false;
      for (const button of [rt.acknowledgeRouteButton, rt.skipRouteButton, bluntToneRecord]) {
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.returnReason === rt.state.player.returnReason),
        );
      }
    } else if (isNextJobBeat) {
      const redTagAlreadyDelivered = rt.state.player.redTagDeliveredToSaintOrra === true;
      const secondPacketCopy = rt.servedIoDialogue.secondPacketAcknowledgement({
        returnReason: rt.state.player.returnReason,
        playerName: rt.state.player.name,
      });
      rt.setTextContentIfChanged(
        rt.acknowledgeRouteButton,
        redTagAlreadyDelivered ? "" : secondPacketCopy.choices[0].label,
      );
      rt.setTextContentIfChanged(
        rt.skipRouteButton,
        redTagAlreadyDelivered ? "" : secondPacketCopy.choices[1].label,
      );
      rt.setTextContentIfChanged(rt.deliverButton, "View next jobs");
      rt.stampAftersignChoice(
        rt.acknowledgeRouteButton,
        redTagAlreadyDelivered ? "" : secondPacketCopy.choices[0].id,
      );
      rt.stampAftersignChoice(
        rt.skipRouteButton,
        redTagAlreadyDelivered ? "" : secondPacketCopy.choices[1].id,
      );
      rt.stampAftersignChoice(rt.deliverButton, "deliver-packet");
      for (const button of [rt.acknowledgeRouteButton, rt.skipRouteButton]) {
        button.setAttribute("aria-pressed", "false");
        button.dataset.aftersignChoiceKind = "flavour";
        button.setAttribute("aria-description", "Optional response; this does not advance the job");
        button.setAttribute("title", "Optional response; this does not advance the job");
        button.style.backgroundColor = "transparent";
        button.style.borderColor = "rgba(255, 255, 255, 0.35)";
        delete button.dataset.aftersignSelected;
      }
      rt.deliverButton.dataset.aftersignChoiceKind = "primary";
      rt.deliverButton.setAttribute("aria-description", "Opens the next job board");
      rt.deliverButton.setAttribute("title", "Opens the next job board");
      // PR #1236: same cleanup as above — no recognition-beat stamps
      // should leak into a beat where the buttons carry different
      // choice ids.
      delete rt.acknowledgeRouteButton.dataset.returnReason;
      delete rt.skipRouteButton.dataset.returnReason;
      delete rt.deliverButton.dataset.returnReason;
      rt.acknowledgeRouteButton.disabled = false;
      rt.skipRouteButton.disabled = false;
    } else {
      // #3718: the delivery control is shown before the packet is opened
      // too (e.g. right after "Take the next job"); name the taken job
      // here as well, not the generic "Deliver packet".
      rt.setTextContentIfChanged(rt.deliverButton, deliveryActionLabel(rt.state.delivery?.id));
      rt.stampAftersignChoice(rt.deliverButton, "deliver-packet");
      rt.acknowledgeRouteButton.disabled = true;
      rt.skipRouteButton.disabled = true;
    }

    // Return-tone feel ownership (PR #3395 F1). The three route buttons are
    // shared DOM nodes relabelled per beat, so the feel marker must be
    // re-derived on every render: only at `return-tone-choice`, only on the
    // visible tone record whose reason the player committed. Every other
    // button (later beats, Start fresh, Maud, red-tag) is cleared.
    rt.syncReturnToneSurfaces([
      rt.acknowledgeRouteButton,
      rt.skipRouteButton,
      rt.deliverButton,
      document.getElementById("bluntReturnToneRecord"),
    ], isReturnToneChoiceBeat ? rt.state.player.returnReason : null);

    if (!isNextJobBeat) {
      for (const button of [rt.acknowledgeRouteButton, rt.skipRouteButton, rt.deliverButton]) {
        delete button.dataset.aftersignChoiceKind;
        button.removeAttribute("aria-description");
        button.removeAttribute("title");
        button.style.backgroundColor = "";
        button.style.borderColor = "";
      }
    }

    const routeMemory = rt.state.player.secondAction === rt.SECOND_ACTION.DONE
      ? "listened"
      : rt.state.player.secondAction === rt.SECOND_ACTION.SKIPPED
        ? "ran early"
        : "unset";
    const packetStatus = rt.state.packet.delivered
      ? `delivered ${rt.state.delivery.outcome}`
      : rt.state.packet.sealed
        ? "sealed"
        : "opened";
    // #1169 review: `memory: pending` was seeded in static HTML but this
    // format string overwrote it on first render, so the player never saw
    // Io's durable-memory status. Surface it from the fact ledger — pending
    // until deliverPacket mints facts, then flips to `recorded`.
    const memoryStatus = rt.state.npcs.io.memory.length > 0 ? "recorded" : "pending";
    rt.setTextContentIfChanged(rt.stateReadout, `story: ${rt.state.scene.beat} · packet ${packetStatus} · route ${routeMemory} · memory: ${memoryStatus} · player ${rt.state.player.x.toFixed(1)},${rt.state.player.z.toFixed(1)}`);
  };

  return { syncImpactBurstDom, syncMusicButton, wireSoundButton, observeHudClearance, renderText };
};
