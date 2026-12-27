/**
 * Mounts Io's repeat-job affordance. The return line is deliberately
 * revealed by the player's button click rather than a harness-only input.
 */
export function renderAftersignIoLoopAffordance(container, copy, onSafeJob) {
  const { safeJobLabel, returnLine } = copy;
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = safeJobLabel;
  button.addEventListener("click", () => {
    const returnLineElement = document.createElement("p");
    returnLineElement.textContent = returnLine;
    // #3711: `.hud` bottom-aligns the card, so the revealed line grows the
    // panel upward and lifted the job-take receipt above a phone's top edge.
    // Keep the tapped button where the finger left it; the line opens below.
    const topBefore = button.getBoundingClientRect().top;
    container.replaceChildren(button, returnLineElement);
    const lift = topBefore - button.getBoundingClientRect().top;
    if (lift > 0 && typeof window !== "undefined" && typeof window.scrollBy === "function") {
      window.scrollBy(0, -lift);
    }
    // When a board offer is present, the safe-job tap also selects it.
    onSafeJob?.();
  });
  container.replaceChildren(button);
  return button;
}
