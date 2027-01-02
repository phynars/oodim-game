import { episodeTwoJobForStory } from "./episodeTwoJobs.js";

const ANSWER_COPY = Object.freeze({
  take: "Niko: You took the shortcut. I kept the registry clerk looking the other way—once.",
  refuse: "Niko: You refused the shortcut. The long way cost time, but not your name.",
});

// #3055 — the Unaddressed Child's two tappable answers. The ids are the
// durable values whitelisted in persistence.js and in main.js's restore.
const UNADDRESSED_CHILD_ANSWER_COPY = Object.freeze({
  "i-dont-know": "I don't know.",
  "i-know-where-to-begin": "I know where to begin.",
});

const UNADDRESSED_CHILD_RESPONSE_COPY = Object.freeze({
  "i-dont-know": "Unaddressed Child: You said, \"I don't know.\" Then we begin by listening together.",
  "i-know-where-to-begin": "Unaddressed Child: You said, \"I know where to begin.\" Then show me the first door.",
});

const UNADDRESSED_CHILD_CALL_COPY = Object.freeze({
  follow: "Follow",
  decline: "Decline",
});

export const resolveEpisodeTwoActOneEnding = ({ story, delivery } = {}) => {
  const job = episodeTwoJobForStory(story);
  const answer = story?.nikoShortcutAnswer;
  if (
    !job
    || story?.episodeTwoAcceptedJobId !== job.id
    || delivery?.id !== job.deliveryId
    || !ANSWER_COPY[answer]
  ) return null;
  return Object.freeze({
    id: "episode-two-act-one",
    jobName: job.name,
    answer,
    answerLine: ANSWER_COPY[answer],
  });
};

// #3032 — stable beat ids that durably mark the Act II opening after the
// player taps Continue to Act II from the Act I ending card. Persistence
// stores `state.scene.beat`, and `restoreFlagshipBeat` passes unlisted beat
// ids through, so these survive reload without a new migration entry.
export const ACT_TWO_OPENING_BEATS = Object.freeze({
  take: "episode-two-act-two-take-opening",
  refuse: "episode-two-act-two-refuse-opening",
});

const ACT_TWO_OPENING_COPY = Object.freeze({
  take: "Act II — The clerk's lamp stays lit. Niko's shortcut bought you one quiet door.",
  refuse: "Act II — The long way is still under your shoes. Niko lets your name arrive before you do.",
});

export const ACT_TWO_OPENING_CONTINUATION = "episode-two-act-two-opening";

export const EPISODE_TWO_NEXT_BEAT = "episode-two-after-unaddressed-child";

const BEYOND_FIRST_DOOR_COPY = Object.freeze({
  take: "Beyond the quiet door, the clerk's lamp throws your shadow onto a wall of unclaimed letters. The Unaddressed Child touches one: \"This one is yours to carry next.\"",
  refuse: "Beyond the door, the long corridor smells of rain and old ink. The Unaddressed Child stops at a wall of unclaimed letters: \"This one is yours to carry next.\"",
});

// #3587 — durable steps past the first door. `through` = the player stepped
// through and faces the wall of letters; the letter ids record the choice
// made there. Persistence and restore whitelist exactly these values.
export const FIRST_DOOR_STEPS = Object.freeze(["through", "read-name", "pocket-unread"]);
export const isFirstDoorStep = (value) => FIRST_DOOR_STEPS.includes(value);

const FIRST_DOOR_LETTER_CHOICES = Object.freeze([
  Object.freeze({ id: "read-name", label: "Read the name on the letter" }),
  Object.freeze({ id: "pocket-unread", label: "Pocket it unread" }),
]);

const FIRST_DOOR_LETTER_RESPONSE = Object.freeze({
  "read-name": "The name is written in your own hand, from a delivery you have not made yet. The Unaddressed Child nods: \"Now you know who is waiting.\"",
  "pocket-unread": "You slip the letter into your satchel, seal unbroken. The Unaddressed Child smiles: \"Some names should arrive before they are read.\"",
});

export const ACT_THREE_DELIVERY = Object.freeze({
  "read-name": Object.freeze({
    recipient: "The Registry Clerk at the lamp window",
    sceneId: "episode-two-act-three-read-name-delivery",
    controlLabel: "Hand the clerk the letter you read",
    reaction: "Registry Clerk: You read the name before you came. It's in your own hand, so I'll take it from you.",
  }),
  "pocket-unread": Object.freeze({
    recipient: "The Unaddressed Child",
    sceneId: "episode-two-act-three-pocket-unread-delivery",
    controlLabel: "Give the Child the sealed letter",
    reaction: "Unaddressed Child: You kept the seal unbroken. Then the name arrives before it's read.",
  }),
});

// #3705 — after the letter is delivered, the Unaddressed Child asks the
// player to follow. Each answer has its own line before the E2 end card.
export const ACT_THREE_CHILD_CHOICES = Object.freeze([
  Object.freeze({ id: "follow", label: "Follow the Child" }),
  Object.freeze({ id: "decline", label: "Decline and stay" }),
]);
export const ACT_THREE_CHILD_CHOICE_COPY = Object.freeze({
  follow: "Unaddressed Child: Then walk with me. The next door has your name on it too.",
  decline: "Unaddressed Child: Then I'll go on alone. Remember that you let me.",
});
export const isActThreeChildChoice = (value) => Object.hasOwn(ACT_THREE_CHILD_CHOICE_COPY, value ?? "");

export const EPISODE_THREE_OPENINGS = Object.freeze({
  "read-name:follow": Object.freeze({
    location: "Night Post — lamp window",
    io: "Io: At the Night Post, you read the name on the letter. You chose to follow the Child. The courier is back; the next door is open.",
    sceneId: "episode-three-follow-lamp",
    controlLabel: "Read the courier's fresh letter",
    nextStep: "The courier sets a fresh letter beneath the lamp. Its address is waiting for your next delivery.",
  }),
  "read-name:decline": Object.freeze({
    location: "Night Post — return desk",
    io: "Io: At the Night Post, you read the name on the letter. You chose to decline the Child. The courier is back; the quiet corridor is yours to keep.",
    sceneId: "episode-three-decline-return-desk",
    controlLabel: "Read the courier's return-desk letter",
    nextStep: "The courier places a fresh letter on the return desk. Its address is waiting for your next delivery.",
  }),
  "pocket-unread:follow": Object.freeze({
    location: "Night Post — sealed-letter rack",
    io: "Io: At the Night Post, you pocketed the letter unread. You chose to follow the Child. The courier is back; the next door is open.",
    sceneId: "episode-three-follow-sealed-letter-rack",
    controlLabel: "Read the courier's sealed-rack letter",
    nextStep: "The courier hangs a sealed letter on the rack. Its address is waiting for your next delivery.",
  }),
  "pocket-unread:decline": Object.freeze({
    location: "Night Post — quiet corridor desk",
    io: "Io: At the Night Post, you pocketed the letter unread. You chose to decline the Child. The courier is back; the quiet corridor is yours to keep.",
    sceneId: "episode-three-decline-quiet-corridor-desk",
    controlLabel: "Read the courier's corridor-desk letter",
    nextStep: "The courier leaves a sealed letter at the quiet corridor desk. Its address is waiting for your next delivery.",
  }),
});

export const renderEpisodeTwoNextBeat = (
  doc,
  { answer, firstDoorStep, actThreeEntered, letterDeliveredSceneId, actThreeChildChoice, episodeThreeSceneId },
  onReplayActTwo,
  onFirstDoorStep,
  onEnterActThree,
  onDeliverLetter,
  onActThreeChildChoice,
  onEnterEpisodeThree,
  onFreshStart,
) => {
  const host = doc?.getElementById("episodeOneEnding");
  if (!host) return null;
  const step = isFirstDoorStep(firstDoorStep) ? firstDoorStep : "door";
  const delivery = ACT_THREE_DELIVERY[step] ?? null;
  const delivered = delivery?.sceneId === letterDeliveredSceneId;
  const childChoice = delivered && isActThreeChildChoice(actThreeChildChoice) ? actThreeChildChoice : null;
  const actThreeState = delivery ? `${actThreeEntered === true}:${delivered}:${childChoice ?? "none"}:${episodeThreeSceneId ?? "none"}` : "none";
  const existing = host.querySelector?.('[data-episode-two-next-beat="true"]');
  if (
    existing
    && existing.getAttribute("data-first-door-step") === step
    && existing.getAttribute("data-act-three-state") === actThreeState
  ) return existing;
  host.replaceChildren();
  host.setAttribute("data-continuation", EPISODE_TWO_NEXT_BEAT);
  const card = doc.createElement("section");
  card.setAttribute("data-episode-two-next-beat", "true");
  card.setAttribute("data-first-door-step", step);
  card.setAttribute("data-act-three-state", actThreeState);
  card.setAttribute("data-niko-shortcut-answer", answer);
  const makeButton = (label, attrs, onClick) => {
    const button = doc.createElement("button");
    button.type = "button";
    button.textContent = label;
    for (const [key, value] of Object.entries(attrs)) button.setAttribute(key, value);
    button.style.pointerEvents = "auto";
    button.style.minHeight = "44px";
    button.addEventListener("click", () => {
      if (button.disabled) return;
      button.disabled = true;
      Promise.resolve(onClick?.()).then((keepDisabled) => {
        if (keepDisabled !== true) button.disabled = false;
      }, () => { button.disabled = false; });
    });
    return button;
  };
  const replay = makeButton(
    "Replay Act II question (rewinds)",
    { "data-act-two-continuation": "replay-act-two" },
    () => onReplayActTwo?.(),
  );
  if (step !== "door") {
    const title = doc.createElement("strong");
    // #3696 — tapping "Carry the letter into Act III" must visibly open
    // Act III, not leave the "Beyond the first door" heading in place.
    if (actThreeEntered && step !== "through") {
      title.setAttribute("data-act-three-title", "true");
      title.textContent = "Episode 2, Act III — The letter's recipient";
    } else {
      title.textContent = "Episode 2 — Beyond the first door";
    }
    const beyond = doc.createElement("p");
    beyond.setAttribute("data-episode-two-beyond-door", "true");
    beyond.textContent = BEYOND_FIRST_DOOR_COPY[answer] ?? BEYOND_FIRST_DOOR_COPY.refuse;
    card.append(title, beyond);
    if (step === "through") {
      const choices = doc.createElement("div");
      choices.setAttribute("data-first-door-letter-choices", "true");
      for (const choice of FIRST_DOOR_LETTER_CHOICES) {
        choices.append(makeButton(
          choice.label,
          { "data-first-door-letter": choice.id },
          () => onFirstDoorStep?.(choice.id),
        ));
      }
      card.append(choices, replay);
    } else {
      const response = doc.createElement("p");
      response.setAttribute("data-first-door-letter-response", step);
      response.textContent = FIRST_DOOR_LETTER_RESPONSE[step];
      if (!actThreeEntered) {
        const continueButton = makeButton(
          "Carry the letter into Act III",
          { "data-act-three-continuation": "enter" },
          () => onEnterActThree?.(),
        );
        card.append(response, continueButton, replay);
      } else {
        const scene = doc.createElement("section");
        scene.setAttribute("data-act-three-scene-id", delivery.sceneId);
        const recipient = doc.createElement("p");
        recipient.textContent = delivery.recipient;
        scene.append(recipient);
        if (delivered) {
          const reaction = doc.createElement("p");
          reaction.setAttribute("data-act-three-reaction", step);
          reaction.textContent = delivery.reaction;
          const completionTitle = doc.createElement("h2");
          completionTitle.setAttribute("data-episode-two-completion-title", "true");
          completionTitle.textContent = "Episode 2 finale";
          const completion = doc.createElement("p");
          completion.setAttribute("data-act-three-continuation", "content-complete");
          // #3766 — the finale must not claim there is no further story, and
          // the player must see where the story stops before any tap: the
          // ending is stated up front, not revealed by the courier control.
          completion.setAttribute("data-episode-three-ending", "true");
          // Kept as short as the old line: the #3739 end card must fit 844px.
          completion.textContent = "Episode 2 is complete and your progress is saved.";
          if (episodeThreeSceneId && childChoice) {
            const childLine = doc.createElement("p");
            childLine.setAttribute("data-act-three-child-response", childChoice);
            childLine.textContent = ACT_THREE_CHILD_CHOICE_COPY[childChoice];
            const opening = EPISODE_THREE_OPENINGS[`${step}:${childChoice}`];
            const episodeThree = doc.createElement("section");
            episodeThree.setAttribute("data-episode-three-scene-id", episodeThreeSceneId);
            const title = doc.createElement("h2");
            title.textContent = "Episode 3 — The courier returns";
            const location = doc.createElement("p");
            location.setAttribute("data-episode-three-location", `${step}-${childChoice}`);
            location.textContent = opening.location;
            const io = doc.createElement("p");
            io.setAttribute("data-episode-three-io-choice", childChoice);
            io.textContent = opening.io;
            const beat = doc.createElement("p");
            beat.setAttribute("data-episode-three-next-beat", "true");
            beat.textContent = opening.nextStep;
            const control = makeButton(
              opening.controlLabel,
              { "data-episode-three-next-control": childChoice },
              () => {
                // #3812 AC4 / #3813 F1: the first tap is a real beat — new
                // text AND a new control. The honest "to be continued"
                // marker comes only after that beat, never a disabled button.
                beat.textContent = "The courier marks the address for the road ahead.";
                const setOut = makeButton(
                  "Set out for the marked address",
                  { "data-episode-three-second-control": childChoice },
                  () => {
                    beat.textContent = "You tuck the letter away and step toward the marked address.";
                    const ending = doc.createElement("section");
                    ending.setAttribute("data-episode-three-to-be-continued", "true");
                    const marker = doc.createElement("p");
                    marker.textContent = "End of the playable story — the next delivery is not playable yet.";
                    // PR #3815 F2: a real restart — clears and re-saves the
                    // run (resetSliceSave), not a link that reloads the save.
                    const freshStart = makeButton(
                      "Start a fresh delivery",
                      { "data-episode-three-fresh-start": "true" },
                      () => onFreshStart?.(),
                    );
                    ending.append(marker, freshStart);
                    setOut.replaceWith(ending);
                    return true;
                  },
                );
                control.replaceWith(setOut);
                return true;
              },
            );
            episodeThree.append(title, location, io, beat, control);
            scene.append(reaction, childLine, episodeThree);
          } else if (childChoice) {
            const childLine = doc.createElement("p");
            childLine.setAttribute("data-act-three-child-response", childChoice);
            childLine.textContent = ACT_THREE_CHILD_CHOICE_COPY[childChoice];
            const opening = EPISODE_THREE_OPENINGS[`${step}:${childChoice}`];
            const episodeThree = doc.createElement("section");
            const openingId = `episode-three-child-${childChoice}-opening`;
            episodeThree.setAttribute("data-episode-three-opening-id", openingId);
            const title = doc.createElement("h2");
            title.textContent = "Episode 2 finale";
            const location = doc.createElement("p");
            location.setAttribute("data-episode-three-location", `${step}-${childChoice}`);
            location.textContent = opening.location;
            const io = doc.createElement("p");
            io.setAttribute("data-episode-three-io-choice", childChoice);
            io.textContent = opening.io;
            const controls = doc.createElement("div");
            controls.setAttribute("data-episode-three-controls", childChoice);
            const controlButton = makeButton(
              childChoice === "follow" ? "Meet the courier at the lamp" : "Meet the courier at the desk",
              { "data-episode-three-control": childChoice },
              () => onEnterEpisodeThree?.(opening.sceneId),
            );
            controls.append(controlButton);
            episodeThree.append(title, location, io, controls);
            // #3734: the Episode 2 ending card keeps every tapped choice label.
            const endCard = doc.createElement("p");
            endCard.setAttribute("data-episode-two-end-card", "true");
            const firstDoorLabel = FIRST_DOOR_LETTER_CHOICES.find((choice) => choice.id === step)?.label;
            const childChoiceLabel = ACT_THREE_CHILD_CHOICES.find((choice) => choice.id === childChoice)?.label;
            endCard.textContent = [
              firstDoorLabel ? `First door: ${firstDoorLabel}.` : null,
              `Delivery: ${delivery.controlLabel}.`,
              childChoiceLabel ? `Follow or decline: ${childChoiceLabel}.` : null,
            ].filter(Boolean).join(" ");
            scene.append(reaction, childLine, completionTitle, completion, endCard, episodeThree);
          } else {
            const ask = doc.createElement("p");
            ask.setAttribute("data-act-three-child-ask", "true");
            ask.textContent = "Unaddressed Child: The letter's gone where it belongs. Will you follow me?";
            const choices = doc.createElement("div");
            choices.setAttribute("data-act-three-child-choices", "true");
            for (const choice of ACT_THREE_CHILD_CHOICES) {
              choices.append(makeButton(
                choice.label,
                { "data-act-three-child-choice": choice.id },
                () => onActThreeChildChoice?.(choice.id),
              ));
            }
            scene.append(reaction, ask, choices);
          }
        } else {
          scene.append(makeButton(
            delivery.controlLabel,
            { "data-act-three-delivery": delivery.sceneId },
            () => onDeliverLetter?.(delivery.sceneId),
          ));
        }
        card.append(response, scene, replay);
      }
    }
    host.append(card);
    doc.getElementById("line")?.replaceChildren();
    return card;
  }
  const title = doc.createElement("strong");
  title.textContent = "End of Episode 2, Act II";
  const copy = doc.createElement("p");
  // Product plan AC: a card that offers a forward control must not claim
  // that no further story is available (false ending, run ccab473b).
  copy.textContent = "The Unaddressed Child leads you to a door with no name. Your progress is saved; step through when you are ready to go on.";
  const outcome = doc.createElement("p");
  outcome.setAttribute("data-episode-two-continuation-outcome", "entered-first-door");
  outcome.textContent = "You enter the first door. Your progress is saved, and a future episode will continue from here.";
  // #3587 — a forward, non-destructive, saved step past the door so the
  // player is not left with only rewind / wipe controls.
  const forward = makeButton(
    "Step through the first door",
    { "data-episode-two-next-step": "through-first-door" },
    () => onFirstDoorStep?.("through"),
  );
  card.append(title, copy, outcome, forward, replay);
  host.append(card);
  doc.getElementById("line")?.replaceChildren();
  return card;
};

/**
 * Resolves the Act II opening that the current beat + story should render.
 * The beat is the source of truth: the stable Act II beat id decides that
 * an opening renders, and `story.nikoShortcutAnswer` decides which one.
 */
export const actTwoOpeningForStory = ({ beat, story, delivery } = {}) => {
  const answer = story?.nikoShortcutAnswer;
  const job = episodeTwoJobForStory(story);
  if (beat !== ACT_TWO_OPENING_BEATS[answer]) return null;
  const unaddressedChildAnswer = UNADDRESSED_CHILD_ANSWER_COPY[story?.unaddressedChildAnswer]
    ? story.unaddressedChildAnswer
    : null;
  return Object.freeze({
    id: beat,
    answer,
    doorChoice: job?.doorChoice ?? null,
    copy: ACT_TWO_OPENING_COPY[answer],
    unaddressedChildAnswer,
    unaddressedChildCallAnswer: UNADDRESSED_CHILD_CALL_COPY[story?.unaddressedChildCallAnswer]
      ? story.unaddressedChildCallAnswer
      : null,
    deliveryOutcome: typeof delivery?.outcome === "string" && delivery.outcome !== "unknown"
      ? delivery.outcome
      : null,
    deliveryName: "Episode 1 blue packet",
    continued: story?.episodeTwoActTwoContinued === true,
    firstDoorStep: isFirstDoorStep(story?.episodeTwoFirstDoorStep) ? story.episodeTwoFirstDoorStep : null,
    actThreeEntered: story?.episodeTwoActThreeEntered === true,
    letterDeliveredSceneId: typeof story?.episodeTwoLetterDeliveredSceneId === "string"
      ? story.episodeTwoLetterDeliveredSceneId
      : null,
    actThreeChildChoice: isActThreeChildChoice(story?.episodeTwoActThreeChildChoice)
      ? story.episodeTwoActThreeChildChoice
      : null,
    episodeThreeSceneId: typeof story?.episodeThreeSceneId === "string"
      ? story.episodeThreeSceneId
      : null,
  });
};

export const renderEpisodeTwoActTwoOpening = (
  doc,
  opening,
  onUnaddressedChildAnswer,
  onReplayActTwo,
  onContinueBeyondActTwo,
  onUnaddressedChildCallAnswer,
) => {
  const host = doc?.getElementById("episodeOneEnding");
  if (!host || !opening) return null;
  const childAnswer = UNADDRESSED_CHILD_ANSWER_COPY[opening.unaddressedChildAnswer]
    ? opening.unaddressedChildAnswer
    : null;
  const childState = childAnswer ?? "unanswered";
  const callState = opening.unaddressedChildCallAnswer ?? "unanswered";
  // Called once per frame by lineForBeat — keep the rendered card stable so
  // repeated calls don't detach it between the current frame and the next.
  const existing = host.querySelector?.(`[data-act-two-opening-id="${opening.id}"]`);
  if (
    existing
    && existing.getAttribute("data-unaddressed-child-state") === childState
    && existing.getAttribute("data-unaddressed-child-call-state") === callState
  ) return existing;
  host.replaceChildren();
  host.setAttribute("data-continuation", ACT_TWO_OPENING_CONTINUATION);
  const card = doc.createElement("section");
  card.setAttribute("data-act-two-opening-id", opening.id);
  card.setAttribute("data-niko-shortcut-answer", opening.answer);
  card.setAttribute("data-unaddressed-child-state", childState);
  card.setAttribute("data-unaddressed-child-call-state", callState);
  const title = doc.createElement("strong");
  title.textContent = "Episode 2 — Act II";
  const copy = doc.createElement("p");
  copy.textContent = opening.copy;
  const child = doc.createElement("div");
  child.setAttribute("data-npc", "unaddressed-child");
  if (childAnswer) {
    const response = doc.createElement("p");
    response.setAttribute("data-unaddressed-child-response", "true");
    response.textContent = UNADDRESSED_CHILD_RESPONSE_COPY[childAnswer];
    const endCard = doc.createElement("p");
    endCard.setAttribute("data-act-two-end-card", "true");
    const job = episodeTwoJobForStory({ doorChoice: opening.doorChoice });
    endCard.textContent = [
      `Act II complete. Delivery confirmed: ${job?.name ?? "Unknown delivery"}. Shortcut answer: ${opening.answer}.`,
      `Unaddressed Child: Where do you begin? Your answer: ${childAnswer === "i-know-where-to-begin"
        ? opening.answer === "take" ? "I know where to begin by the quiet door." : "I know where to begin the long way."
        : UNADDRESSED_CHILD_ANSWER_COPY[childAnswer]}`,
      opening.unaddressedChildCallAnswer
        ? `Unaddressed Child call: ${UNADDRESSED_CHILD_CALL_COPY[opening.unaddressedChildCallAnswer]}.`
        : null,
      opening.deliveryOutcome ? `${opening.deliveryName ?? "Delivery"} outcome: ${opening.deliveryOutcome}.` : null,
    ].filter(Boolean).join(" ");
    const completionTitle = doc.createElement("h2");
    completionTitle.setAttribute("data-act-two-completion-title", "true");
    completionTitle.textContent = "End of Episode 2, Act II";
    const completion = doc.createElement("p");
    completion.setAttribute("data-act-two-continuation", "content-complete");
    completion.textContent = "Episode 2, Act II is complete.";
    const continued = doc.createElement("p");
    continued.setAttribute("data-act-two-continuation", "to-be-continued");
    continued.textContent = "The next story beat is waiting beyond the first door. Your progress is saved; continue when you are ready.";
    const continueButton = doc.createElement("button");
    continueButton.type = "button";
    continueButton.textContent = "Enter the first door";
    continueButton.setAttribute("data-act-two-continuation", "enter-first-door");
    continueButton.style.pointerEvents = "auto";
    continueButton.style.minHeight = "44px";
    continueButton.addEventListener("click", () => onContinueBeyondActTwo?.());
    const replay = doc.createElement("button");
    replay.type = "button";
    replay.textContent = "Replay Act II choices";
    replay.setAttribute("data-act-two-continuation", "replay-act-two");
    replay.style.pointerEvents = "auto";
    replay.style.minHeight = "44px";
    replay.addEventListener("click", () => onReplayActTwo?.());
    child.append(response, endCard, completionTitle, completion, continued, continueButton, replay);
  } else {
    const question = doc.createElement("p");
    question.textContent = "Unaddressed Child: Where do you begin?";
    child.append(question);
    const callQuestion = doc.createElement("p");
    callQuestion.textContent = "Unaddressed Child: Will you follow the call?";
    child.append(callQuestion);
    if (opening.unaddressedChildCallAnswer) {
      const acknowledgement = doc.createElement("p");
      acknowledgement.setAttribute("data-unaddressed-child-call-response", "true");
      acknowledgement.textContent = `You said you would ${opening.unaddressedChildCallAnswer}.`;
      child.append(acknowledgement);
    }
    for (const [answerId, label] of Object.entries(UNADDRESSED_CHILD_CALL_COPY)) {
      const choice = doc.createElement("button");
      choice.type = "button";
      choice.textContent = label;
      choice.setAttribute("data-unaddressed-child-call-answer", answerId);
      const selected = answerId === opening.unaddressedChildCallAnswer;
      choice.setAttribute("aria-pressed", String(selected));
      choice.disabled = Boolean(opening.unaddressedChildCallAnswer);
      choice.style.pointerEvents = "auto";
      choice.style.minHeight = "44px";
      choice.addEventListener("click", () => onUnaddressedChildCallAnswer?.(answerId));
      child.append(choice);
    }
    for (const [answerId, label] of Object.entries(UNADDRESSED_CHILD_ANSWER_COPY)) {
      const choice = doc.createElement("button");
      choice.type = "button";
      choice.textContent = answerId === "i-know-where-to-begin"
        ? opening.answer === "take" ? "I know where to begin by the quiet door." : "I know where to begin the long way."
        : label;
      choice.setAttribute("data-unaddressed-child-answer", answerId);
      choice.style.pointerEvents = "auto";
      choice.style.minHeight = "44px";
      choice.addEventListener("click", () => onUnaddressedChildAnswer?.(answerId));
      child.append(choice);
    }
  }
  card.append(title, copy, child);
  host.append(card);
  doc.getElementById("line")?.replaceChildren();
  return card;
};

export const renderEpisodeTwoActOneEnding = (doc, ending, onContinue) => {
  if (!doc || !ending) return null;
  const host = doc.getElementById("episodeOneEnding");
  if (!host) return null;
  // Once the player has advanced to the Act II opening, keep that card
  // across the per-frame lineForBeat rebuild attempts.
  if (host.getAttribute?.("data-continuation") === ACT_TWO_OPENING_CONTINUATION) {
    return host.querySelector?.("[data-act-two-opening-id]") ?? host;
  }
  // #3055: the Act I card must rebuild once the Child's answer lands so
  // the card names it. Without the state gate, the per-frame render keeps
  // the unanswered variant forever.
  const childState = ending.unaddressedChildAnswer ?? "unanswered";
  const existing = host.querySelector?.(`[data-ending-id="${ending.id}"]`);
  if (existing && existing.getAttribute?.("data-unaddressed-child-state") === childState) {
    return existing;
  }
  host.replaceChildren();
  host.setAttribute("data-continuation", "episode-two-act-one-ending");
  const card = doc.createElement("section");
  card.className = "episode-two-act-one-ending";
  card.setAttribute("data-ending-id", ending.id);
  card.setAttribute("data-episode-two-job", ending.jobName);
  card.setAttribute("data-niko-shortcut-answer", ending.answer);
  card.setAttribute("data-niko-shortcut-selected", "true");
  card.setAttribute("data-unaddressed-child-state", childState);
  const title = doc.createElement("strong");
  title.textContent = "Episode 2 — Act I";
  const job = doc.createElement("p");
  job.textContent = `Carried: ${ending.jobName}.`;
  const answer = doc.createElement("p");
  answer.textContent = ending.answerLine;
  answer.setAttribute("data-npc", "niko-thread");
  const continueButton = doc.createElement("button");
  continueButton.type = "button";
  continueButton.textContent = "Continue to Act II";
  continueButton.setAttribute("data-episode-two-next-step", "act-two-continuation");
  continueButton.style.pointerEvents = "auto";
  continueButton.style.minHeight = "44px";
  continueButton.addEventListener("click", () => {
    if (continueButton.disabled) return;
    continueButton.disabled = true;
    continueButton.setAttribute("data-continuation-state", "pending");
    continueButton.setAttribute("aria-busy", "true");
    continueButton.textContent = "Opening Act II…";
    // The continuation persists the Act II beat before the opening renders
    // (#3488). While it is in flight the control shows its pending state; if
    // the page is still on this card when it settles (e.g. the save was
    // refused), the control becomes tappable again so the player can retry.
    const restore = () => {
      if (!continueButton.isConnected) return;
      continueButton.disabled = false;
      continueButton.removeAttribute("data-continuation-state");
      continueButton.removeAttribute("aria-busy");
      continueButton.textContent = "Continue to Act II";
    };
    let pending;
    try {
      pending = onContinue?.();
    } catch (error) {
      restore();
      throw error;
    }
    Promise.resolve(pending).then(restore, restore);
  });
  card.append(title, job, answer, continueButton);
  host.append(card);
  const line = doc.getElementById("line");
  line?.replaceChildren();
  return card;
};
