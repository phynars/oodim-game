// Shared timed press-marker lifecycle for served AFTERSIGN controls.
// Controllers supply their surface attribute and any surface-specific work;
// this module owns attachment, duration parsing, re-arm prevention, and cleanup.

const FALLBACK_HOLD_MS = 96;
const attachedButtons = new WeakSet();

export function resolvePressHoldMs(button, propertyName, { computed = true } = {}) {
  const source = computed ? getComputedStyle(button) : button.style;
  const raw = source.getPropertyValue(propertyName).trim();
  const holdMs = Number.parseFloat(raw);
  return Number.isFinite(holdMs) && holdMs > 0 ? holdMs : FALLBACK_HOLD_MS;
}

export function attachPressEnvelope(button, {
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
  if (!(button instanceof HTMLButtonElement) || attachedButtons.has(button)) return () => {};
  attachedButtons.add(button);

  let cleanupTimer = null;
  const onDown = (event) => {
    onPointerDown?.(button, event);
    if (button.getAttribute(attribute) === "pressing" || !canArm(button)) return;

    const holdMs = resolvePressHoldMs(button, holdProperty, { computed: computedHold });
    const lifecycle = onArm?.(button, event);
    button.setAttribute(attribute, "pressing");
    onPressed?.(button, event);

    cleanupTimer = window.setTimeout(() => {
      cleanupTimer = null;
      onCleanup?.(button, lifecycle);
    }, holdMs);
  };

  const onEnd = (event) => {
    onPointerRelease?.(button, event);
    onRelease?.(button, event);
  };

  button.addEventListener("pointerdown", onDown, { passive: true });
  button.addEventListener("pointerup", onEnd, { passive: true });
  button.addEventListener("pointercancel", onEnd, { passive: true });

  return () => {
    if (cleanupTimer !== null) window.clearTimeout(cleanupTimer);
    button.removeEventListener("pointerdown", onDown);
    button.removeEventListener("pointerup", onEnd);
    button.removeEventListener("pointercancel", onEnd);
    attachedButtons.delete(button);
  };
}
