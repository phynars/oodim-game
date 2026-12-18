/**
 * Authoritative player-visible copy for Io's next-job offer. The outcome comes
 * from the just-completed packet; an absent outcome represents the first run.
 */
const FIRST_RUN = Object.freeze({
  heading: "One clean job. Start there.",
  safeJobLabel: "Take the safe job",
  returnLine: "Bring it back sealed. We can talk when you're through.",
});

const TRUSTED_RUN = Object.freeze({
  heading: "You kept the seal. Take the next job.",
  safeJobLabel: "Take the next job",
  returnLine: "You kept the seal. I have another quiet route for you.",
});

const DISTRUSTED_RUN = Object.freeze({
  heading: "You opened it. The work narrows.",
  safeJobLabel: "Take the careful job",
  returnLine: "You opened it. This one stays in sight until you return.",
});

export const ioOfferCopyFor = (packetOutcome) => {
  if (packetOutcome === "sealed") return TRUSTED_RUN;
  if (packetOutcome === "opened") return DISTRUSTED_RUN;
  return FIRST_RUN;
};

export const ioOfferHeading = (packetOutcome) => ioOfferCopyFor(packetOutcome).heading;

// Canonical acknowledgement copy for every job ID selected by
// `selectIoJobOffers(offeredJobsMemoryFromIoMemory(...))` in main.js.
// Unknown IDs retain the generic fallback below; a rendered offer must never
// use it because its selection is a visible player commitment.
import {
  AFTERSIGN_JOB_IDS,
  hasExactAftersignJobKeys,
} from "./jobRegistry.js";

const JOB_ACCEPTED_LINE_BY_JOB_ID = Object.freeze({
  "job-safe-delivery":
    "The lit stair, then. Keep the seal closed. Return with it whole; I will know you chose care.",
  "job-sealed-return":
    "Bring the sealed return by the back stair. Its witness stays intact because you chose to keep it closed.",
  "job-private-ledger":
    "Carry the private ledger without a public name. I will know whether you kept its account in your own hands.",
  "job-night-transfer":
    "Cross after the bell. Do not mistake the quiet for permission. When you return, I will remember that you chose the dark — and whether you let it choose your way home.",
  "job-signed-receipt":
    "Get it in ink. A promise is lighter when someone has to carry it. I remember who made it answer.",
  "job-low-risk-errand":
    "Stay where the light can find you. Bring back what it lets you keep. I remember caution.",
  "job-redemption-route":
    "Pay it back. The account is still open because I left it open. I remember who returned.",
  "job-wax-debt-repair":
    "Mend the wax debt before you take another seal. Bring the repair run home and I will mark the loss answered.",
});

const DEFAULT_JOB_ACCEPTED_LINE =
  "Take the job. Keep the return open — I will remember what you bring back.";

export const AFTERSIGN_JOB_ACCEPTED_COPY = JOB_ACCEPTED_LINE_BY_JOB_ID;

/**
 * Resolve Io's acknowledgement for a selected job. Unknown, missing, and
 * non-string IDs intentionally receive the generic acknowledgement.
 *
 * @param {unknown} jobId
 * @returns {string}
 */
export function aftersignJobAcceptedLine(jobId) {
  if (typeof jobId !== "string") return DEFAULT_JOB_ACCEPTED_LINE;
  return JOB_ACCEPTED_LINE_BY_JOB_ID[jobId] ?? DEFAULT_JOB_ACCEPTED_LINE;
}

export const AFTERSIGN_JOB_ACCEPTED_JOB_IDS = AFTERSIGN_JOB_IDS;

export const aftersignJobAcceptedCopyIsComplete =
  hasExactAftersignJobKeys(JOB_ACCEPTED_LINE_BY_JOB_ID) &&
  AFTERSIGN_JOB_IDS.every((jobId) =>
    typeof JOB_ACCEPTED_LINE_BY_JOB_ID[jobId] === "string",
  );
