// Every story route a spec starts from, written once (helpers/route.ts says
// how a route is played or seeded). Each route ends with the beat or control
// where it lands, and stops BEFORE the control a test is about: a test that
// checks the Unlit Door choice starts at the door and taps the choice itself.
//
// Add a route here rather than a list of taps in a spec. A new route records
// its fixture (aftersign/e2e/checkpoints/<name>.json) on its first run in the
// box; commit that file with the spec.
import { beat, choice, see, tap, type Route, type RouteStep } from "./route";

export type ReturnReason = "kind" | "evasive" | "blunt";
export type MaudChoice = "remembered-name" | "archive-decoy";
export type DoorChoice =
  "keep-official-record" | "protect-private-lie" | "hang-new-sign";
export type NikoAnswer = "take" | "refuse";
export type VigilChoice = "light-vigil" | "spare-vigil";
export type M6Journey = "safe" | "risky";
type DeliveryJourney = "direct" | M6Journey;

/**
 * The shared Episode 1 journey which ends after starting Episode 2. Consumers
 * perform these operations with their own tap/postcondition adapters when the
 * route needs injected delivery behavior or additional visibility assertions.
 */
export type DoorJourneyStep =
  | { action: "deliver"; jobId: "job-safe-delivery" | "job-night-transfer"; journey: DeliveryJourney }
  | { action: "return-reason"; reason: ReturnReason }
  | { action: "choice"; id: "ask-for-next-job" | "accept-second-packet" | "deliver-packet" | "open-unlit-door" | "begin-episode-two" }
  | { action: "orra-payback" }
  | { action: "maud-choice"; choice: MaudChoice }
  | { action: "door-choice"; choice: DoorChoice };

/** The canonical direct Episode 1 progression through the Unlit Door. */
export const doorJourney = (reason: ReturnReason, maud: MaudChoice, door: DoorChoice, journey: DeliveryJourney = "direct"): DoorJourneyStep[] => [
  { action: "deliver", jobId: "job-safe-delivery", journey },
  { action: "return-reason", reason },
  { action: "choice", id: "ask-for-next-job" },
  { action: "choice", id: "accept-second-packet" },
  { action: "choice", id: "deliver-packet" },
  { action: "deliver", jobId: "job-night-transfer", journey: "direct" },
  { action: "orra-payback" },
  { action: "maud-choice", choice: maud },
  { action: "choice", id: "open-unlit-door" },
  { action: "door-choice", choice: door },
  { action: "choice", id: "begin-episode-two" },
];

const deliveryChoice = (journey: DeliveryJourney): RouteStep[] =>
  journey === "direct"
    ? []
    : [
        tap('[data-aftersign-tap-choice="take-the-long-way"]'),
        ...(journey === "risky"
          ? [tap('[data-aftersign-tap-choice="take-the-shortcut"]')]
          : []),
      ];

const toPacketChoice = (journey: DeliveryJourney = "direct"): RouteStep[] => [
  beat("packet-offered"),
  tap('#offeredJobs button[data-offered-job-id="job-safe-delivery"]'),
  tap("#packetButton"),
  beat("packet-choice"),
  ...deliveryChoice(journey),
];

const toReturnTone = (journey: DeliveryJourney = "direct"): RouteStep[] => [
  ...toPacketChoice(journey),
  choice("acknowledge-kiosk"),
  choice("deliver-packet"),
  beat("packet-delivered"),
  choice("return-to-io"),
  beat("io-return-recognition"),
];

const firstDelivery = (
  reason: ReturnReason,
  journey: DeliveryJourney = "direct",
): RouteStep[] => [
  ...toReturnTone(journey),
  tap(`button[data-return-reason="${reason}"]:not([disabled])`),
  beat("return-tone-choice"),
  choice("ask-for-next-job"),
  beat("io-next-job"),
];

// The night transfer delivered and back at Io: "Carry the name" is offered.
const toBellArchiveOffer = (
  reason: ReturnReason,
  journey: DeliveryJourney = "direct",
): RouteStep[] => [
  ...firstDelivery(reason, journey),
  choice("accept-second-packet"),
  choice("deliver-packet"),
  beat("packet-offered"),
  tap('#offeredJobs button[data-offered-job-id="job-night-transfer"]'),
  tap("#packetButton"),
  beat("packet-choice"),
  choice("acknowledge-kiosk"),
  choice("deliver-packet"),
  beat("packet-delivered"),
  choice("return-to-io"),
  beat("io-return-recognition"),
];

const toBellArchive = (
  reason: ReturnReason,
  maud: MaudChoice,
  journey: DeliveryJourney = "direct",
): RouteStep[] => [
  ...toBellArchiveOffer(reason, journey),
  tap(
    'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])',
  ),
  tap(`button[data-maud-name-choice="${maud}"]`),
  see('[data-ending-id^="maud-bell-archive"]'),
];

const toDoorChoices = (
  reason: ReturnReason,
  maud: MaudChoice,
  journey: DeliveryJourney = "direct",
): RouteStep[] => [
  ...toBellArchive(reason, maud, journey),
  choice("open-unlit-door"),
  see('button[data-choice-id="keep-official-record"]:not([disabled])'),
];

const toBeginEpisodeTwo = (
  reason: ReturnReason,
  maud: MaudChoice,
  door: DoorChoice,
  journey: DeliveryJourney = "direct",
): RouteStep[] => [
  ...toDoorChoices(reason, maud, journey),
  choice(door),
  see("#beginEpisodeTwo"),
];

const toEpisodeTwoJob = (
  reason: ReturnReason,
  maud: MaudChoice,
  door: DoorChoice,
): RouteStep[] => [
  ...toBeginEpisodeTwo(reason, maud, door),
  tap("#beginEpisodeTwo"),
  tap("#acceptEpisodeTwoJob:not([disabled])"),
  see('button[data-niko-shortcut-choice="take"]'),
];

const toActOneEnd = (
  reason: ReturnReason,
  maud: MaudChoice,
  door: DoorChoice,
  niko: NikoAnswer,
): RouteStep[] => [
  ...toEpisodeTwoJob(reason, maud, door),
  tap(`button[data-niko-shortcut-choice="${niko}"]`),
  see('[data-ending-id="episode-two-act-one"]'),
];

const m6ActOneEndRoute = (
  journey: M6Journey,
  door: DoorChoice,
  jobId: string,
  niko: NikoAnswer,
): Route => {
  const reason = journey === "safe" ? "kind" : "blunt";
  const maud = journey === "safe" ? "remembered-name" : "archive-decoy";
  return {
    name: `m6-act-one-end--${journey}--${door}--${niko}`,
    steps: [
      ...toBeginEpisodeTwo(reason, maud, door, journey),
      tap("#beginEpisodeTwo"),
      see(`#episodeTwoJob[data-episode-two-job-id="${jobId}"]`),
      tap("#acceptEpisodeTwoJob:not([disabled])"),
      tap(`button[data-niko-shortcut-choice="${niko}"]`),
      see('[data-ending-id="episode-two-act-one"]'),
    ],
  };
};

// #3264: the second job taken as the red tag (Take the second packet -> Red tag
// -> Deliver red tag to Saint Orra), back at Io with "Carry the name" offered.
const toRedTagReturn = (reason: ReturnReason): RouteStep[] => [
  ...firstDelivery(reason),
  choice("accept-second-packet"),
  see('#packetButton[data-packet-job="red-tag"]'),
  tap("#packetButton"),
  beat("packet-choice"),
  // The reported phone path acknowledges Io, then takes the visible
  // route-risk fork before delivering the red tag.
  choice("acknowledge-kiosk"),
  tap('[data-aftersign-tap-choice="take-the-long-way"]:not([disabled])'),
  choice("deliver-packet"),
  beat("packet-delivered"),
  choice("return-to-io"),
  beat("io-return-recognition"),
  see(
    'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])',
  ),
];

// #3582: the player report reaches the red-tag return without taking the
// optional route-risk fork.
const toDirectRedTagReturn = (reason: ReturnReason): RouteStep[] => [
  ...firstDelivery(reason),
  choice("accept-second-packet"),
  see('#packetButton[data-packet-job="red-tag"]'),
  tap("#packetButton"),
  beat("packet-choice"),
  choice("acknowledge-kiosk"),
  choice("deliver-packet"),
  beat("packet-delivered"),
  choice("return-to-io"),
  beat("io-return-recognition"),
  see(
    'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])',
  ),
];

// #3328 / #3380: the live replay's path — red tag delivered, the name carried
// to the Bell Archive, the Unlit Door decided — landing on Begin Episode 2.
const toRedTagBeginEpisodeTwo = (
  reason: ReturnReason,
  maud: MaudChoice,
  door: DoorChoice,
): RouteStep[] => [
  ...toRedTagReturn(reason),
  tap(
    'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])',
  ),
  tap(`button[data-maud-name-choice="${maud}"]`),
  see('[data-ending-id^="maud-bell-archive"]'),
  choice("open-unlit-door"),
  see(`button[data-choice-id="${door}"]:not([disabled])`),
  choice(door),
  see("#beginEpisodeTwo"),
];

// Episode 1 ends at Io's next-job beat by either vigil choice (main.js
// handles light-vigil / spare-vigil by committing the Episode 1 ending card).
const toEpisodeOneVigilEnd = (
  reason: ReturnReason,
  vigil: VigilChoice,
): RouteStep[] => [
  ...firstDelivery(reason),
  // #3265: the vigil actions stay behind the "Go to Saint Orra's vigil" opener.
  tap("#openVigilChoiceButton"),
  choice(vigil),
  see("#episodeOneEnding [data-ending-id]"),
];

// Episode 2 Act II: Continue to Act II on the Act I card, then the Child's
// question answered; the end-of-available-content line is on screen (#3203).
const toActTwoEnd = (
  reason: ReturnReason,
  maud: MaudChoice,
  door: DoorChoice,
  niko: NikoAnswer,
): RouteStep[] => [
  ...toActOneEnd(reason, maud, door, niko),
  tap('[data-episode-two-next-step="act-two-continuation"]'),
  tap(
    `[data-act-two-opening-id="episode-two-act-two-${niko}-opening"] button:has-text("${niko === "take" ? "I know where to begin" : "I don't know."}")`,
  ),
  see('[data-act-two-continuation="content-complete"]'),
];

/** Episode 1, the safe delivery is picked and the packet tapped: the packet
 *  choice is on screen. Nothing is saved yet at this beat, so it has no
 *  checkpoint fixture; specs tap it with playSteps(route.steps). */
export const packetChoice = (): Route => ({
  name: "e1-packet-choice",
  steps: toPacketChoice(),
});

/** Episode 1, first delivery complete and Io's three return-tone controls are visible. */
// #3447: the first packet delivered, stopping before "Return to Io" so the
// spec's own tap writes the session's save (and its lastSeenBucket). Played
// with playSteps, never seeded: a delivered save restores to
// io-return-recognition, and a seed would carry the recording's bucket.
// So it is not in USED_ROUTES and has no checkpoint fixture.
export const packetDelivered = (): Route => ({
  name: "e1-packet-delivered",
  steps: [
    ...toPacketChoice(),
    choice("acknowledge-kiosk"),
    choice("deliver-packet"),
    beat("packet-delivered"),
  ],
});

export const returnTone = (): Route => ({
  name: "e1-return-tone",
  steps: toReturnTone(),
});

/** Episode 1, first delivery returned with `reason`: Io offers the next job. */
export const nextJob = (reason: ReturnReason): Route => ({
  name: `e1-next-job--${reason}`,
  steps: firstDelivery(reason),
});

// One more sealed, acknowledged delivery from the packet-offered beat,
// landing on the next packet-offered beat (Io's "deliver-packet" opens the
// offer card).
const sealedAcknowledgedLoop = (jobId: string): RouteStep[] => [
  tap(`#offeredJobs button[data-offered-job-id="${jobId}"]`),
  tap("#packetButton"),
  beat("packet-choice"),
  choice("acknowledge-kiosk"),
  choice("deliver-packet"),
  beat("packet-delivered"),
  choice("return-to-io"),
  beat("io-return-recognition"),
  tap('button[data-return-reason="blunt"]:not([disabled])'),
  beat("return-tone-choice"),
  choice("ask-for-next-job"),
  beat("io-next-job"),
  choice("deliver-packet"),
  beat("packet-offered"),
];

/** Four sealed, acknowledged deliveries in a row (safe, night transfer, signed
 *  receipt, night transfer): the offer card now holds the trusted-courier jobs. */
export const trustedCourierOffers = (): Route => ({
  name: "e1-trusted-courier-offers--blunt",
  steps: [
    ...firstDelivery("blunt"),
    choice("deliver-packet"),
    beat("packet-offered"),
    ...sealedAcknowledgedLoop("job-night-transfer"),
    ...sealedAcknowledgedLoop("job-signed-receipt"),
    ...sealedAcknowledgedLoop("job-night-transfer"),
    see("#job-offer-job-sealed-return"),
  ],
});

/** Episode 1, the red tag reached Saint Orra and Io offers "Carry the name".
 *  No checkpoint fixture: the saved `dirty` flag races the 1180 ms delivery
 *  persist, so specs tap it with playSteps(route.steps). */
export const redTagReturn = (reason: ReturnReason): Route => ({
  name: `e1-red-tag-return--${reason}`,
  steps: toRedTagReturn(reason),
});

/** #3582's reported red-tag return, which does not take the route-risk fork. */
export const directRedTagReturn = (reason: ReturnReason): Route => ({
  name: `e1-direct-red-tag-return--${reason}`,
  steps: toDirectRedTagReturn(reason),
});

/** Episode 1, the red tag is accepted and its visible packet is ready for the opening gesture. */
export const redTagLeaveName = (reason: ReturnReason): Route => ({
  name: `e1-red-tag-leave-name--${reason}`,
  steps: [
    ...firstDelivery(reason),
    choice("accept-second-packet"),
    see('#packetButton[data-packet-job="red-tag"]'),
  ],
});

/** Episode 1 ended through the red tag, Bell Archive and Unlit Door: Begin
 *  Episode 2 is on screen. Built on redTagReturn, so it has no checkpoint
 *  fixture for the same save race; specs tap it with playSteps(route.steps). */
export const redTagBeginEpisodeTwo = (
  reason: ReturnReason,
  maud: MaudChoice,
  door: DoorChoice,
): Route => ({
  name: `e2-begin-red-tag--${reason}--${maud}--${door}`,
  steps: toRedTagBeginEpisodeTwo(reason, maud, door),
});

/** Episode 1, the night transfer is delivered and Io offers "Carry the name". */
export const bellArchiveOffer = (reason: ReturnReason): Route => ({
  name: `e1-bell-archive-offer--${reason}`,
  // The `see` lives here, not in toBellArchiveOffer, so routes built on
  // toBellArchive keep their recorded stepsHash.
  steps: [
    ...toBellArchiveOffer(reason),
    see(
      'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])',
    ),
  ],
});

/** Episode 1, the Unlit Door is open and its three choices are on screen. */
export const doorChoices = (reason: ReturnReason, maud: MaudChoice): Route => ({
  name: `e1-door--${reason}--${maud}`,
  steps: toDoorChoices(reason, maud),
});

/** Episode 1 is over: the Begin Episode 2 control is on screen. */
export const beginEpisodeTwo = (
  reason: ReturnReason,
  maud: MaudChoice,
  door: DoorChoice,
): Route => ({
  name: `e2-begin--${reason}--${maud}--${door}`,
  steps: toBeginEpisodeTwo(reason, maud, door),
});

/** Episode 2's job is accepted: Niko's shortcut choice is on screen. */
export const episodeTwoJob = (
  reason: ReturnReason,
  maud: MaudChoice,
  door: DoorChoice,
): Route => ({
  name: `e2-job--${reason}--${maud}--${door}`,
  steps: toEpisodeTwoJob(reason, maud, door),
});

/** M6's authored journeys land on the Episode 2 Act I ending after visible job and Niko-answer taps. */
export const m6ActOneEnd = (
  journey: M6Journey,
  door: DoorChoice,
  jobId: string,
  niko: NikoAnswer,
): Route => m6ActOneEndRoute(journey, door, jobId, niko);

/** Episode 2 Act I is over with Niko answered: its ending card is on screen. */
export const actOneEnd = (
  reason: ReturnReason,
  maud: MaudChoice,
  door: DoorChoice,
  niko: NikoAnswer,
): Route => ({
  name: `e2-act-one-end--${reason}--${maud}--${door}--${niko}`,
  steps: toActOneEnd(reason, maud, door, niko),
});

/** Episode 1 is over by `vigil` at Io's next-job beat: its ending card is on screen. */
export const episodeOneVigilEnd = (
  reason: ReturnReason,
  vigil: VigilChoice,
): Route => ({
  name: `e1-vigil-end--${reason}--${vigil}`,
  steps: toEpisodeOneVigilEnd(reason, vigil),
});

/** Episode 2 Act II is over with the Child answered: the chapter is complete. */
export const actTwoEnd = (
  reason: ReturnReason,
  maud: MaudChoice,
  door: DoorChoice,
  niko: NikoAnswer,
): Route => ({
  name: `e2-act-two-end--${reason}--${maud}--${door}--${niko}`,
  steps: toActTwoEnd(reason, maud, door, niko),
});

/** The routes the specs use. checkpoints.spec.ts checks each one that has a
 *  committed fixture. Add a route here when a spec starts using it. */
export const USED_ROUTES: Route[] = [
  trustedCourierOffers(),
  packetChoice(),
  nextJob("kind"),
  nextJob("evasive"),
  nextJob("blunt"),
  redTagReturn("kind"),
  redTagBeginEpisodeTwo("kind", "remembered-name", "keep-official-record"),
  bellArchiveOffer("blunt"),
  doorChoices("kind", "remembered-name"),
  beginEpisodeTwo("blunt", "archive-decoy", "keep-official-record"),
  episodeTwoJob("kind", "remembered-name", "keep-official-record"),
  episodeTwoJob("blunt", "archive-decoy", "keep-official-record"),
  actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"),
  actOneEnd("blunt", "archive-decoy", "keep-official-record", "refuse"),
  episodeOneVigilEnd("kind", "light-vigil"),
  episodeOneVigilEnd("kind", "spare-vigil"),
  actTwoEnd("blunt", "archive-decoy", "keep-official-record", "take"),
  actTwoEnd("blunt", "archive-decoy", "keep-official-record", "refuse"),
];
