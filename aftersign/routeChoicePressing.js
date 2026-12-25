// Canonical route-choice press owner for the served AFTERSIGN surface.
//
// Sibling of `jobOfferPressing.js` and `packetOfferPressing.js`. The
// played surface at the packet-choice beat is `#routeChoice`
// (`aftersign/index.html:1002`), which hosts two committing buttons —
// `#acknowledgeRouteButton` ("I listened") and `#skipRouteButton`
// ("I ran early"). Both are one-tap forks: pointerdown fires and the
// touch is released before `:active` can drive a paintable
// compression (Playwright's `touchscreen.tap()` dispatches
// touchstart+touchend in ~1ms; real fingers aren't much slower on a
// one-tap commit).
//
// This module owns the press envelope. On pointerdown we stamp
// `data-aftersign-route-choice-press="pressing"` on the tapped button
// and schedule a restore via `setTimeout(hold-ms)` so the CSS rule
// for the pressing marker
// (see `#routeChoice button[data-aftersign-route-choice-press="pressing"]`
// in `index.html`) paints the compressed + sunk transform for the
// full hold window — a press-juice probe or a real player's eye
// lands INSIDE the compressed envelope regardless of finger contact
// duration.
//
// SOURCE OF TRUTH — the four numeric constants (scale 0.972, lift 1px,
// hold-ms 96, easing cubic-bezier(.2,.8,.2,1)) live in ONE place:
// the :root CSS variables authored on `#aftersign/index.html`.
// `routeChoicePressFeedback.ts` mirrors those numbers and its
// pure-runner-registered served contract check reds the CI lane if the
// CSS values drift. This module reads the computed values and only
// carries defensive fallbacks.

import { attachPressEnvelope } from "./pressEnvelope.js";
import { mountPressControls } from "./pressControlMountHelper.js";

const FALLBACK_SCALE = 0.972;
const FALLBACK_LIFT_PX = 1;
const ROUTE_CHOICE_BUTTON_SELECTOR =
  "#routeChoice button#acknowledgeRouteButton, #routeChoice button#skipRouteButton";

function resolvePositiveNumber(button, propertyName, fallback) {
  const raw = getComputedStyle(button).getPropertyValue(propertyName).trim();
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function prefersReducedMotion() {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function stampPressedTransform(button) {
  // The class rule is the ordinary paint path. This inline stamp is its
  // belt-and-suspenders counterpart: a one-tap commit can synchronously
  // change dialogue visibility, so writing the resolved transform before
  // that work ensures the player gets one settled compression frame.
  if (prefersReducedMotion()) return;
  const scale = resolvePositiveNumber(
    button,
    "--aftersign-route-choice-press-scale-from",
    FALLBACK_SCALE,
  );
  const liftPx = resolvePositiveNumber(
    button,
    "--aftersign-route-choice-press-lift-px",
    FALLBACK_LIFT_PX,
  );
  button.style.transform = `translateY(${liftPx}px) scale(${scale})`;
}

/** Attach the canonical route-choice press marker to one button. */
export function attachRouteChoicePressing(button) {
  attachPressEnvelope(button, {
    attribute: "data-aftersign-route-choice-press",
    holdProperty: "--aftersign-route-choice-press-hold-ms",
    onPressed: stampPressedTransform,
    onCleanup: (target) => {
      // Do not clobber a future state stamped during this hold.
      if (target.getAttribute("data-aftersign-route-choice-press") === "pressing") {
        target.removeAttribute("data-aftersign-route-choice-press");
      }
      // Hand release back to the authored CSS transition.
      target.style.transform = "";
    },
  });
}

// Route choices can be inserted after startup, so retain observation while
// centralizing discovery, retry, and duplicate-listener protection.
mountPressControls(ROUTE_CHOICE_BUTTON_SELECTOR, attachRouteChoicePressing, true);
