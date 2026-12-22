// Canonical job-offer press owner for the served AFTERSIGN surface.
//
// Each rendered offer owns its pointerdown listener. This avoids the
// document-capture delegation path whose target resolution did not reach the
// served Playwright touch surface, while preserving the CSS-owned press marker.
//
// Pointer capture (added after PR #1911 review): the served surface is a phone
// viewport where a fingertip drifts a few pixels during the hold. Without
// setPointerCapture, that drift means `pointerup`/`click` can retarget to a
// neighbouring element and the button never sees the release — leaving it
// visually stuck in `data-aftersign-job-take="pressing"` past the hold. On
// `pointerdown` we capture the active pointerId; on `pointerup` /
// `pointercancel` / `lostpointercapture` we release. `?.` guards keep this
// jsdom-safe (Pointer Capture API absent) and browser-quirk-safe.

import { attachPressEnvelope } from "./pressEnvelope.js";

function releasePointerSafely(button, pointerId) {
  if (typeof pointerId !== "number") return;
  if (button.hasPointerCapture?.(pointerId)) {
    button.releasePointerCapture?.(pointerId);
  }
}

/** Attach the canonical press marker to one rendered job-offer button. */
export function attachJobOfferPressing(button) {
  attachPressEnvelope(button, {
    attribute: "data-aftersign-job-take",
    holdProperty: "--aftersign-job-take-hold-ms",
    computedHold: false,
    canArm: (target) => ["ready", "armed"].includes(target.getAttribute("data-aftersign-job-take")),
    // Capture BEFORE arming so a fingertip drift during the hold still
    // routes pointerup + click back to this button.
    onPointerDown: (target, event) => target.setPointerCapture?.(event.pointerId),
    onArm: (target) => {
      const lifecycle = { prior: target.getAttribute("data-aftersign-job-take"), pendingIntent: null };
      lifecycle.observer = new MutationObserver(() => {
        const value = target.getAttribute("data-aftersign-job-take");
        if (value && value !== "pressing") {
          lifecycle.pendingIntent = value;
          target.setAttribute("data-aftersign-job-take", "pressing");
        }
      });
      lifecycle.observer.observe(target, { attributes: true, attributeFilter: ["data-aftersign-job-take"] });
      return lifecycle;
    },
    onCleanup: (target, { prior, observer, pendingIntent }) => {
      observer.disconnect();
      if (pendingIntent !== null) target.setAttribute("data-aftersign-job-take", pendingIntent);
      else if (target.getAttribute("data-aftersign-job-take") === "pressing") target.setAttribute("data-aftersign-job-take", prior);
    },
  });
  // Release the pointer on the natural terminators. `armPressing` owns the
  // visual "pressing" marker (timer-based), so these listeners only manage
  // capture — they intentionally do NOT touch data-aftersign-job-take.
  button.addEventListener(
    "pointerup",
    (event) => releasePointerSafely(button, event.pointerId),
    { passive: true },
  );
  button.addEventListener(
    "pointercancel",
    (event) => releasePointerSafely(button, event.pointerId),
    { passive: true },
  );
  // lostpointercapture fires if the OS steals the pointer (e.g. system
  // gesture). We don't re-capture — releasing is the whole cleanup.
  button.addEventListener("lostpointercapture", () => {}, { passive: true });
}

function attachMountedJobOffers(root = document) {
  root.querySelectorAll("button[data-aftersign-job-take]").forEach(attachJobOfferPressing);
}

attachMountedJobOffers();
new MutationObserver((records) => {
  for (const record of records) {
    for (const node of record.addedNodes) {
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      if (node.matches("button[data-aftersign-job-take]")) attachJobOfferPressing(node);
      attachMountedJobOffers(node);
    }
  }
}).observe(document.body, { childList: true, subtree: true });
