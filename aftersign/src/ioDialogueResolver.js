/**
 * Resolves Io's non-terminal dialogue from an explicit state snapshot and
 * injected copy lookups. DOM ending cards remain owned by main.js.
 */
export const resolveIoDialogue = ({
  beat,
  packet,
  player,
  npcs,
  deliveryId,
  redTagAccepted,
  firstPacketInteracted,
  returningBootLine,
  returningBootBeat,
  secondPacketResponseLine,
  breakMode,
  defaultOfferLine,
  routeOutcomeLine,
  deliveryCompleteLine,
  continueBeats,
  memoryResponseLines,
  memoryRecallLine,
  nextJobPrompt,
  secondPacketAcknowledgement,
  recognitionDialogue,
  offerLine,
  jobOffers,
  offersMemory,
  redTagReturnAcknowledgement,
}) => {
  if (
    firstPacketInteracted === true
    && returningBootLine !== null
    && returningBootBeat !== null
    && beat === returningBootBeat
  ) {
    return returningBootLine;
  }
  if (beat === "packet-choice") {
    return packet.sealed
      ? "Good. Some doors only open for people who can carry a secret without looking inside."
      : "You opened it. The route still glows, but now the city knows curiosity got there first.";
  }
  if (beat === "packet-delivered") {
    const routeMemory = player.routeRisk;
    if (routeMemory?.succeeded) {
      const line = routeOutcomeLine(routeMemory.lastRoute, routeMemory.lastAction);
      if (line) return line;
    }
    return deliveryCompleteLine(deliveryId);
  }
  if (beat === "return-tone-choice") return continueBeats(player.returnReason ?? "evasive")[0].line;
  if (beat === "io-next-job") {
    if (secondPacketResponseLine) return secondPacketResponseLine;
    const reflection = memoryResponseLines({ playerFlags: player.flags, npcMemoryFacts: npcs.io.memory })
      .map((entry) => entry.text).join(" ");
    const recall = firstPacketInteracted === true
      ? memoryRecallLine(packet.sealed ? "packet-sealed" : "packet-opened")
      : null;
    const acknowledgement = secondPacketAcknowledgement({
      returnReason: player.returnReason,
      playerName: player.name,
    }).lines.join(" ");
    return [reflection, recall, nextJobPrompt(), acknowledgement].filter(Boolean).join(" ");
  }
  if (beat === "io-return-recognition") {
    if (firstPacketInteracted !== true) return defaultOfferLine;
    if (deliveryId === "red-tag" && redTagAccepted === true) {
      return redTagReturnAcknowledgement?.(player.selectedJobOfferId)
        ?? "The red tag reached Saint Orra. The route kept its promise, and I kept your name beside it.";
    }
    const contaminated = breakMode === "orra-io-contamination"
      && Array.isArray(npcs.orra?.memory) && npcs.orra.memory.length > 0;
    const packetSealed = firstPacketInteracted === true
      ? (breakMode === "wrong-io-line" || contaminated ? !packet.sealed : packet.sealed)
      : null;
    return recognitionDialogue({ playerId: player.id, packetSealed, memory: npcs.io.memory }).line;
  }
  if (beat === "packet-offered") {
    return offerLine(npcs.io.memory, jobOffers(offersMemory(npcs.io.memory)), player.returnReason);
  }
  return defaultOfferLine;
};
