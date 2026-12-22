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
  onCleanup,
  onPointerDown,
}) {
  if (!(button instanceof HTMLButtonElement) || attachedButtons.has(button)) return;
  attachedButtons.add(button);

  button.addEventListener(
    "pointerdown",
    (event) => {
      onPointerDown?.(button, event);
      if (button.getAttribute(attribute) === "pressing" || !canArm(button)) return;

      const holdMs = resolvePressHoldMs(button, holdProperty, { computed: computedHold });
      const lifecycle = onArm?.(button, event);
      button.setAttribute(attribute, "pressing");
      onPressed?.(button, event);

      window.setTimeout(() => {
        onCleanup?.(button, lifecycle);
      }, holdMs);
    },
    { passive: true },
  );
}
