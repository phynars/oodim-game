const ATTACHED = Symbol("aftersignPressControlMountAttached");

/**
 * Find controls matching `selector` and attach each one exactly once.
 *
 * When no controls are initially present, discovery is retried after DOMContentLoaded.
 * Set `observerEnabled` to true for controls that can be inserted after startup.
 */
export function mountPressControls(selector, attachCallback, observerEnabled) {
  const attach = (element) => {
    if (!(element instanceof Element) || !element.matches(selector) || element[ATTACHED]) {
      return;
    }
    element[ATTACHED] = true;
    attachCallback(element);
  };

  const discover = (root = document) => {
    const controls = [];
    if (root instanceof Element) attach(root);
    if (root.querySelectorAll) {
      root.querySelectorAll(selector).forEach((element) => {
        controls.push(element);
        attach(element);
      });
    }
    return controls.length;
  };

  const initialCount = discover();
  if (initialCount === 0 && document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => discover(), { once: true });
  }

  if (observerEnabled && typeof MutationObserver !== "undefined") {
    new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) discover(node);
        });
      }
    }).observe(document.body, { childList: true, subtree: true });
  }
}
