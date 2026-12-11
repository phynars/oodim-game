import { ioLoopConsequenceLine } from "../src/ioLoopConsequenceCopy.js";
import { IO_DEFAULT_OFFER_LINE } from "../src/ioDefaultOfferCopy.js";
import { ioOfferLineFor } from "../src/ioOfferMemoryLine.js";
import { ioOfferCopyFor, ioOfferHeading } from "../src/ioLoopCopy.js";
import { ioReturnLine } from "../src/ioVoice.js";

/**
 * Resolves the round-to-round offer line without letting the runtime own
 * voice precedence rules.
 */
export function resolveIoRoundOfferLine({
  memory,
  offers,
  returnReason,
  packetDelivered,
  packetSealed,
}) {
  const resolved = ioOfferLineFor(memory, offers, returnReason);
  const sealDecisionMade = packetDelivered || Boolean(returnReason);
  return sealDecisionMade && packetSealed && resolved === IO_DEFAULT_OFFER_LINE
    ? "You kept the blue seal closed. The city noticed; choose the work you can carry next."
    : resolved;
}

/** Renders Io's round voice elements in the visible offer tray. */
export function renderIoRoundVoice({
  document,
  offeredJobs,
  packetOutcome,
  renderAffordance,
  onSafeJob,
}) {
  const outcome = packetOutcome ?? "pending";
  const heading = document.createElement("p");
  heading.setAttribute("data-aftersign-io-offer-heading", "true");
  heading.textContent = ioOfferHeading(packetOutcome);
  offeredJobs.appendChild(heading);

  const consequence = document.createElement("p");
  consequence.id = "ioConsequenceLine";
  consequence.setAttribute("data-aftersign-io-consequence-line", outcome);
  consequence.textContent = ioLoopConsequenceLine(packetOutcome);
  offeredJobs.appendChild(consequence);

  const affordance = document.createElement("section");
  affordance.id = "ioLoopAffordance";
  affordance.setAttribute("data-aftersign-io-loop-affordance", "true");
  affordance.setAttribute("data-aftersign-io-loop-outcome", outcome);
  renderAffordance(
    affordance,
    ioOfferCopyFor(outcome === "sealed" || outcome === "opened" ? outcome : null),
    outcome === "pending" ? undefined : onSafeJob,
  );
  offeredJobs.appendChild(affordance);

  return outcome;
}

/** Resolves the return-recognition voice line from the durable delivery fact. */
export function resolveIoReturnVoice(delivery) {
  const outcome = delivery && typeof delivery.outcome === "string"
    ? delivery.outcome
    : "unknown";
  return { outcome, line: ioReturnLine(outcome) };
}
