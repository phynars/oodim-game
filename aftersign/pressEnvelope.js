// Shared timed press-marker lifecycle for served AFTERSIGN controls.
// Controllers supply their surface attribute and any surface-specific work;
// this module owns attachment, duration parsing, re-arm prevention, and cleanup.
//
// Two attachment shapes share ONE lifecycle core:
//   - `attachPressEnvelope(button, options)` binds to a single button node.
//   - `attachDelegatedPressEnvelope(host, { selector, ...options })` binds
//     capture-phase listeners on a stable ancestor and resolves the button
//     per event, for surfaces whose button nodes are replaced on re-render.

const FALLBACK_HOLD_MS = 96;
const attachedButtons = new WeakSet();

export function resolvePressHoldMs(button, propertyName, { computed = true } = {}) {
  const source = computed ? getComputedStyle(button) : button.style;
  const raw = source.getPropertyValue(propertyName).trim();
  const holdMs = Number.parseFloat(raw);
  return Number.isFinite(holdMs) && holdMs > 0 ? holdMs : FALLBACK_HOLD_MS;
}

function createPressLifecycle({
  attribute,
  holdProperty,
  computedHold = true,
  canArm = () => true,
  onArm,
  onPressed,
  onRelease,
  onCleanup,
  onPointerDown,
  onPointerRelease,
}) {
  const timers = new Map();

  const down = (button, event) => {
    onPointerDown?.(button, event);
    if (button.getAttribute(attribute) === "pressing" || !canArm(button)) return;

    const holdMs = resolvePressHoldMs(button, holdProperty, { computed: computedHold });
    const lifecycle = onArm?.(button, event);
    button.setAttribute(attribute, "pressing");
    onPressed?.(button, event);

    const timer = window.setTimeout(() => {
      timers.delete(button);
      onCleanup?.(button, lifecycle);
    }, holdMs);
    timers.set(button, timer);
  };

  const end = (button, event) => {
    onPointerRelease?.(button, event);
    onRelease?.(button, event);
  };

  const clearTimers = () => {
    for (const timer of timers.values()) window.clearTimeout(timer);
    timers.clear();
  };

  return { down, end, clearTimers };
}

export function attachPressEnvelope(button, options) {
  if (!(button instanceof HTMLButtonElement) || attachedButtons.has(button)) return () => {};
  attachedButtons.add(button);

  const lifecycle = createPressLifecycle(options);
  const onDown = (event) => lifecycle.down(button, event);
  const onEnd = (event) => lifecycle.end(button, event);

  button.addEventListener("pointerdown", onDown, { passive: true });
  button.addEventListener("pointerup", onEnd, { passive: true });
  button.addEventListener("pointercancel", onEnd, { passive: true });

  return () => {
    lifecycle.clearTimers();
    button.removeEventListener("pointerdown", onDown);
    button.removeEventListener("pointerup", onEnd);
    button.removeEventListener("pointercancel", onEnd);
    attachedButtons.delete(button);
  };
}

export function attachDelegatedPressEnvelope(host, { selector, ...options }) {
  if (!host || typeof host.addEventListener !== "function" || !selector) return () => {};

  const lifecycle = createPressLifecycle(options);
  const matchButton = (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== "function") return null;
    return target.closest(selector);
  };
  const onDown = (event) => {
    const button = matchButton(event);
    if (button) lifecycle.down(button, event);
  };
  const onEnd = (event) => {
    const button = matchButton(event);
    if (button) lifecycle.end(button, event);
  };

  // Capture phase so the envelope runs before any stopPropagation() and
  // before a beat-advancing click handler further down the tree.
  host.addEventListener("pointerdown", onDown, true);
  host.addEventListener("pointerup", onEnd, true);
  host.addEventListener("pointercancel", onEnd, true);

  return () => {
    lifecycle.clearTimers();
    host.removeEventListener("pointerdown", onDown, true);
    host.removeEventListener("pointerup", onEnd, true);
    host.removeEventListener("pointercancel", onEnd, true);
  };
}
