// Episode 1 ending resolver + served-page renderer.
//
// Single source of truth for the two M3-E1 endings. The true ending
// records only the actions the player actually took: they kept the blue
// packet sealed and explicitly accepted the red tag. It must not imply a
// delivery to Saint Orra, because the episode ends before that delivery
// happens.

const ENDINGS = {
  true: Object.freeze({
    id: "ending-bell-true",
    cause: "sealed-and-tagged",
    light: "lit",
    bellLine: "The Bell Archive rings Orra's name true.",
    ioLine:
      "You kept the blue packet sealed. You accepted the red tag for Saint Orra.",
    line: "Io keeps the blue packet sealed in the record.",
  }),
  packetOpened: Object.freeze({
    id: "ending-light-out",
    cause: "packet-opened",
    light: "out",
    bellLine: "The Bell Archive rings for the wrong name.",
    ioLine:
      "You opened the blue packet. The archive had to guess who the dark belonged to.",
    line: "The blue packet was opened, and the district light goes out.",
  }),
  redTagWithheld: Object.freeze({
    id: "ending-light-out",
    cause: "red-tag-withheld",
    light: "out",
    bellLine: "The Bell Archive rings for the wrong name.",
    ioLine:
      "The red tag was offered, but you did not accept it. The archive had to guess who the dark belonged to.",
    line: "The red tag was not accepted, and the district light goes out.",
  }),
  mercy: Object.freeze({
    id: "ending-vigil-spared",
    cause: "vigil-spared",
    light: "out",
    bellLine: "The Bell Archive keeps the vigil dark, as you asked.",
    ioLine: "Saint Orra remembers your mercy: you spared the vigil.",
    line: "You spared the vigil, and the district light stays out.",
  }),
};

Object.defineProperty(ENDINGS, "false", {
  value: ENDINGS.redTagWithheld,
  enumerable: false,
  configurable: false,
  writable: false,
});
export const EPISODE_ONE_ENDINGS = Object.freeze(ENDINGS);

export const resolveEpisodeOneEnding = ({
  packetSealed,
  redTagCarried,
  vigilAction,
} = {}) => {
  // Sparing the vigil is a deliberate terminal outcome, independent of the
  // packet and red-tag axes used by the light-vigil ending. In particular,
  // the player can spare it without accepting the red tag; that must still
  // render the mercy outcome rather than a contradictory withheld-tag card
  // that offers the tag immediately below its refusal message.
  if (vigilAction === "spared") {
    return EPISODE_ONE_ENDINGS.mercy;
  }
  // A truthy delivery id or offered-job marker is not evidence that the
  // player accepted the visible handoff control. Only the explicit boolean
  // stamped by that tap may authorize the red-tag memory.
  if (packetSealed && redTagCarried === true) {
    return EPISODE_ONE_ENDINGS.true;
  }
  if (!packetSealed) {
    return EPISODE_ONE_ENDINGS.packetOpened;
  }
  return EPISODE_ONE_ENDINGS.redTagWithheld;
};

/** Render the chosen ending card into the served page. */
export const renderEpisodeOneEnding = (doc, ending, { onBeginEpisodeTwo, onReplayEpisodeOne, terminal } = {}) => {
  if (!doc || typeof doc.getElementById !== "function" || !ending) {
    return null;
  }
  const host = doc.getElementById("episodeOneEnding");
  if (!host) {
    return null;
  }
  const existing = host.firstElementChild;
  const isTerminal = Boolean(terminal?.title || terminal?.line);
  if (
    existing &&
    existing.getAttribute &&
    existing.getAttribute("data-ending-id") === ending.id &&
    (existing.getAttribute("data-ending-cause") ?? "") === (ending.cause ?? "") &&
    existing.getAttribute("data-ending-terminal") === String(isTerminal)
  ) {
    return existing;
  }
  host.replaceChildren();
  const card = doc.createElement("section");
  card.className = "episode-one-ending";
  card.setAttribute("data-ending-id", ending.id);
  card.setAttribute("data-ending-terminal", String(isTerminal));
  if (ending.cause) {
    card.setAttribute("data-ending-cause", ending.cause);
  }
  const title = doc.createElement("strong");
  // The vigil card is an intermediate outcome; the leave-name branch is the
  // terminal Episode 1 outcome for this run.
  title.textContent = terminal?.title ?? "Saint Orra's vigil";
  const bell = doc.createElement("p");
  bell.className = "episode-one-ending__bell";
  bell.textContent = ending.bellLine;
  const outcome = doc.createElement("p");
  outcome.className = "episode-one-ending__outcome";
  outcome.textContent = ending.line;
  const recall = doc.createElement("p");
  recall.className = "episode-one-ending__recall";
  recall.textContent = ending.ioLine;
  const vigil = doc.createElement("p");
  vigil.className = "episode-one-ending__vigil";
  vigil.setAttribute("data-vigil-action", ending.vigilAction ?? "lit");
  vigil.textContent = ending.vigilLine;
  const districtLight = doc.createElement("p");
  districtLight.className = "episode-one-ending__light";
  districtLight.setAttribute("data-district-light", ending.light);
  districtLight.textContent =
    ending.light === "out"
      ? "South district light: out"
      : "South district light: lit";
  card.append(title, bell, outcome, recall, districtLight);
  if (terminal?.line) {
    const terminalLine = doc.createElement("p");
    terminalLine.className = "episode-one-ending__terminal";
    terminalLine.textContent = terminal.line;
    card.appendChild(terminalLine);
  }
  if (typeof onBeginEpisodeTwo === "function") {
    const beginEpisodeTwo = doc.createElement("button");
    beginEpisodeTwo.type = "button";
    beginEpisodeTwo.id = "beginEpisodeTwo";
    beginEpisodeTwo.textContent = "Begin Episode 2";
    beginEpisodeTwo.addEventListener("click", onBeginEpisodeTwo);
    card.appendChild(beginEpisodeTwo);
  }
  if (typeof onReplayEpisodeOne === "function") {
    const replayEpisodeOne = doc.createElement("button");
    replayEpisodeOne.type = "button";
    replayEpisodeOne.id = "replayEpisodeOne";
    replayEpisodeOne.textContent = "Replay Episode 1";
    replayEpisodeOne.addEventListener("click", onReplayEpisodeOne);
    card.appendChild(replayEpisodeOne);
  }
  host.appendChild(card);

  // The line surface belongs to the active beat. Once its outcome has been
  // committed to the ending card, leaving a prior recall or choice prompt
  // there makes the card repeat the recall and invite a choice that is over.
  const line = doc.getElementById("line");
  if (line) {
    line.replaceChildren();
  }

  return card;
};

/** Publish the durable ending identity to the observable game surface. */
export const publishEpisodeOneEndingToWindowGame = (win, ending) => {
  if (!win || !ending || !ending.id) {
    return false;
  }
  const game = win.__game;
  if (!game || typeof game !== "object") {
    return false;
  }
  const story =
    game.story && typeof game.story === "object" ? game.story : {};
  story.endingId = ending.id;
  story.endingCause = ending.cause ?? null;
  if (!game.story) {
    game.story = story;
  }
  return true;
};
