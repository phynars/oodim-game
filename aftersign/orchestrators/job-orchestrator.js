// Coordinates the job-board primitives behind main.js-owned runtime dependencies.
// DOM construction and click effects remain injected because they are served-page concerns.
export const createJobOrchestrator = ({
  selectIoJobOffers,
  fingerprintJobOfferAction,
  offeredJobsMemoryFromIoMemory,
  resolveAftersignJobTakeFeel,
  defaultJobTakeFeel,
  offerTrayState,
  setOfferTrayVisibility,
  routeRiskMemoryForPacketChoice,
  buildRouteRiskRenderSignature,
}) => {
  const applyJobTakeFeelToButton = (element, row, state) => {
    if (!element || typeof element.setAttribute !== "function") return;
    const feel = row && typeof row === "object" ? row : defaultJobTakeFeel;
    const nextState = state === "armed" ? "armed" : "ready";
    element.setAttribute("data-aftersign-job-take", nextState);
    if (typeof feel.actionId === "string" && feel.actionId.length > 0) {
      element.setAttribute("data-aftersign-job-take-action", feel.actionId);
    }
    const style = element.style;
    if (!style || typeof style.setProperty !== "function") return;
    style.setProperty("--aftersign-job-take-duration-ms", `${feel.durationMs}ms`);
    style.setProperty("--aftersign-job-take-hold-ms", `${feel.holdMs}ms`);
    style.setProperty("--aftersign-job-take-travel-px", `${feel.travelPx}px`);
    style.setProperty("--aftersign-job-take-scale-from", `${feel.scaleFrom}`);
    style.setProperty("--aftersign-job-take-scale-peak", `${feel.scalePeak}`);
    style.setProperty("--aftersign-job-take-scale-settle", `${feel.settleScale}`);
    style.setProperty("--aftersign-job-take-glow-peak", `${feel.glowPeakOpacity}`);
    style.setProperty("--aftersign-job-take-glow-settle", `${feel.glowSettleOpacity}`);
    style.setProperty("--aftersign-job-take-shadow-lift-px", `${feel.shadowLiftPx}px`);
    const easing = feel.easing || defaultJobTakeFeel.easing;
    style.setProperty("--aftersign-job-take-easing-press", easing.press);
    style.setProperty("--aftersign-job-take-easing-release", easing.release);
    style.setProperty("--aftersign-job-take-easing-glow", easing.glow);
  };

  const resolveOfferTray = (beat) => offerTrayState({ beat, offers: [] });

  const resolveRouteRiskRender = (deliveryId, routeRisk) => {
    const render = routeRiskMemoryForPacketChoice(routeRisk);
    return {
      ...render,
      signature:
        `${deliveryId}|` +
        buildRouteRiskRenderSignature(render.memory) +
        (render.hideActions.length > 0
          ? `|hide:${render.hideActions.join(",")}`
          : ""),
    };
  };

  const resolveOffers = (ioMemory) => {
    const memory = offeredJobsMemoryFromIoMemory(ioMemory);
    const offers = selectIoJobOffers(memory);
    return {
      memory,
      offers,
      fingerprints: offers.map((offer) => ({
        semanticKey: fingerprintJobOfferAction(offer).semanticKey,
      })),
    };
  };

  return {
    applyJobTakeFeelToButton,
    fingerprintJobOfferAction,
    resolveOfferTray,
    resolveRouteRiskRender,
    resolveOffers,
    resolveJobTakeFeel: resolveAftersignJobTakeFeel,
    setOfferTrayVisibility,
  };
};
