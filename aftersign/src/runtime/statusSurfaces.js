// AFTERSIGN DOM status surfaces moved out of aftersign/main.js (#3687) so
// main.js is left with composition wiring. Each writer gets its
// collaborators as arguments; main.js keeps one-line delegates.

// Route-memory receipt under #routeRiskChoice: a player-visible line naming
// the route just tapped. It applies only to the delivery it was tapped on.
export const ROUTE_MEMORY_CONFIRMATION_ATTR = "data-aftersign-route-memory-confirmation";

export const stampRouteMemoryConfirmation = ({ confirmationLabel, confirmationDeliveryId, deliveryId }) => {
  if (typeof document === "undefined") return;
  const host = document.querySelector("#routeRiskChoice");
  if (!host) return;
  if (!confirmationLabel || confirmationDeliveryId !== deliveryId) {
    const stale = host.querySelector(`[${ROUTE_MEMORY_CONFIRMATION_ATTR}]`);
    if (stale) stale.remove();
    return;
  }
  let node = host.querySelector(`[${ROUTE_MEMORY_CONFIRMATION_ATTR}]`);
  if (!node) {
    node = document.createElement("p");
    node.setAttribute(ROUTE_MEMORY_CONFIRMATION_ATTR, "");
    node.style.margin = "6px 0 0 0";
    node.style.pointerEvents = "none";
    host.appendChild(node);
  } else if (node.parentElement !== host) {
    host.appendChild(node);
  }
  node.setAttribute("role", "status");
  node.setAttribute("aria-live", "polite");
  const confirmation = `Selected route: ${confirmationLabel}. Route recorded for this delivery.`;
  if (node.textContent !== confirmation) {
    node.textContent = confirmation;
  }
};

// Target-loss feel (#1723): the reticle snaps neutral on the release edge and
// the prompt fades over the 100ms envelope. The clock is the monotonic
// runtime clock, stamped at the release edge (see packet-release.js).
const reticleTransform = (offsetX, offsetY, scale) => `translate3d(${offsetX}px, ${offsetY}px, 0) scale(${scale})`;

export const createTargetLossFeedback = ({ aimReticle, targetLossPrompt, targetLossFeedbackAt, targetLossElapsedMs }) => {
  let lastHadTargetMs = null;
  let firstFramePending = false;
  const sync = (nowMs, hasTarget) => {
    if (hasTarget) {
      lastHadTargetMs = nowMs;
      if (aimReticle) {
        aimReticle.style.transform = reticleTransform(0, 0, 1);
        aimReticle.dataset.targetLossActive = "false";
      }
      if (targetLossPrompt) targetLossPrompt.style.opacity = "0";
      return;
    }
    if (lastHadTargetMs === null) return;
    const feedback = targetLossFeedbackAt(targetLossElapsedMs(lastHadTargetMs, nowMs, firstFramePending));
    firstFramePending = false;
    if (aimReticle) {
      aimReticle.style.transform = reticleTransform(feedback.reticleOffsetX, feedback.reticleOffsetY, feedback.reticleScale);
      aimReticle.dataset.targetLossActive = String(feedback.active);
    }
    if (targetLossPrompt) targetLossPrompt.style.opacity = String(feedback.promptOpacity);
    if (!feedback.active) lastHadTargetMs = null;
  };
  return {
    sync,
    setLastHadTargetMs: (value) => { lastHadTargetMs = value; },
    setFirstFramePending: (value) => { firstFramePending = value; },
    reset: () => {
      lastHadTargetMs = null;
      firstFramePending = false;
      if (targetLossPrompt) targetLossPrompt.style.opacity = "0";
    },
  };
};

// Authored per-tier recognition motion vars (`--io-recognition-*`). Off-beat
// (cue null) they are zeroed so nothing bleeds out of the beat. The warm-ring
// alpha is pre-resolved here: calc() in an rgba() alpha slot invalidates the
// whole box-shadow on engines that reject it (PR #1139).
export const applyIoRecognitionFeelCueVars = (cue, reducedMotion) => {
  const root = document.documentElement;
  const set = (name, value) => root.style.setProperty(name, value);
  if (!cue) {
    for (const name of ["duration-ms", "line-reveal-delay-ms", "line-reveal-duration-ms"]) set(`--io-recognition-${name}`, "0ms");
    for (const name of ["camera-dolly-cm", "camera-yaw-deg", "vignette-alpha", "bloom-alpha", "bloom-ring-alpha"]) set(`--io-recognition-${name}`, "0");
    set("--io-recognition-easing", "linear");
    return;
  }
  const motion = (value) => (reducedMotion ? 0 : value);
  set("--io-recognition-duration-ms", `${motion(cue.durationMs)}ms`);
  set("--io-recognition-camera-dolly-cm", `${motion(cue.cameraDollyCm)}`);
  set("--io-recognition-camera-yaw-deg", `${motion(cue.cameraYawDegrees)}`);
  set("--io-recognition-vignette-alpha", `${cue.vignetteAlpha}`);
  set("--io-recognition-bloom-alpha", `${cue.bloomAlpha}`);
  set("--io-recognition-bloom-ring-alpha", `${Math.min(1, cue.bloomAlpha * 3.6)}`);
  set("--io-recognition-line-reveal-delay-ms", `${motion(cue.lineRevealDelayMs)}ms`);
  set("--io-recognition-line-reveal-duration-ms", `${motion(cue.lineRevealDurationMs)}ms`);
  set("--io-recognition-easing", cue.easing);
};

// Only the committed return-tone button carries the feel surface marker.
export const syncReturnToneSurfaces = (buttons, committedReason, { applyFeel, clearFeel }) => {
  for (const button of buttons) {
    if (!button) continue;
    const owns = typeof committedReason === "string"
      && !button.hidden
      && button.dataset.returnReason === committedReason;
    if (owns) {
      if (!button.hasAttribute("data-aftersign-return-surface") || button.dataset.aftersignReturnTone !== committedReason) {
        button.setAttribute("data-aftersign-return-surface", "");
        applyFeel(button, committedReason);
      }
    } else if (button.hasAttribute("data-aftersign-return-surface") || button.dataset.aftersignReturnTone) {
      clearFeel(button);
    }
  }
};

const mountNotice = (line, id, tag, role, live) => {
  const notice = document.createElement(tag);
  notice.id = id;
  notice.setAttribute("role", role);
  notice.setAttribute("aria-live", live);
  line.insertAdjacentElement("afterend", notice);
  return notice;
};

export const setSaveFailureNotice = (line, setTextContentIfChanged, failed, { authoritative = false } = {}) => {
  if (!line?.parentNode) return;
  const noticeId = authoritative ? "saveFailureNotice" : "localSaveFailureNotice";
  let notice = document.getElementById(noticeId);
  if (!failed) {
    notice?.remove();
    return;
  }
  if (!notice) {
    notice = mountNotice(line, noticeId, "p", "status", "polite");
    notice.style.pointerEvents = "none";
  }
  setTextContentIfChanged(
    notice,
    authoritative
      ? "Save failed. Your progress will retry on the next save."
      : "Save failed locally. Your progress will retry on the next save.",
  );
};

export const setLoadFailureNotice = (line, reloadFromSave, failed) => {
  if (!line?.parentNode) return;
  let notice = document.getElementById("loadFailureNotice");
  if (!failed) {
    notice?.remove();
    return;
  }
  if (notice) return;
  const message = document.createElement("p");
  message.textContent = "Unable to load saved progress. The displayed session may be incomplete.";
  const retry = document.createElement("button");
  retry.type = "button";
  retry.id = "retryLoadSave";
  retry.textContent = "Retry loading save";
  retry.addEventListener("click", () => {
    void reloadFromSave();
  });
  mountNotice(line, "loadFailureNotice", "div", "alert", "assertive").append(message, retry);
};
