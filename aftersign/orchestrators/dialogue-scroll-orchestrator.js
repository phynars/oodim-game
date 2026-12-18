// Dialogue scroll and fixed-chrome coordination. Dependencies are injected so
// the orchestration remains independent of the game module's DOM boot order.
export const createDialogueScrollOrchestrator = ({ document, window, getComputedStyle, ResizeObserver, requestAnimationFrame, setTimeout }) => {
  const syncMoreBelowCue = () => {
    const root = document.scrollingElement || document.documentElement;
    const below = root.scrollHeight - window.innerHeight - window.scrollY;
    document.documentElement.dataset.moreBelow = String(below > 1);
  };

  const topChromeBottom = () => {
    let bottom = 0;
    const chrome = [...document.querySelectorAll("#releaseNotesButton"), ...document.querySelectorAll(".sound-control-corner")];
    chrome.forEach((el) => {
      if (getComputedStyle(el).display === "none" || el.hidden) return;
      const rect = el.getBoundingClientRect();
      if (rect.height > 0 && rect.top < window.innerHeight / 2) bottom = Math.max(bottom, rect.bottom);
    });
    return bottom;
  };

  const scrollDialogueToNewestSection = (section, { alignStart = false, clearTopChrome = false } = {}) => {
    const panel = document.querySelector(".hud .panel");
    if (!panel) return;
    const syncOverflowCue = () => {
      const root = document.scrollingElement || document.documentElement;
      panel.dataset.overflows = String(root.scrollHeight > window.innerHeight + 1);
      syncMoreBelowCue();
    };
    syncOverflowCue();
    const host = section || panel.lastElementChild;
    const resolveTarget = () => {
      if (alignStart) return host;
      const controls = host?.querySelectorAll?.("button:not([disabled])");
      const control = controls?.[controls.length - 1];
      return control?.parentElement || host;
    };
    const pin = () => {
      const target = resolveTarget();
      if (target && target.isConnected && panel.contains(target)) {
        if (alignStart) {
          const offset = clearTopChrome ? topChromeBottom() + 8 : 8;
          const top = Math.max(0, window.scrollY + target.getBoundingClientRect().top - offset);
          const body = document.body;
          const currentPad = parseFloat(body.style.paddingBottom) || 0;
          const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
          if (top > maxScroll) body.style.paddingBottom = `${Math.ceil(currentPad + top - maxScroll)}px`;
          window.scrollTo({ top, left: window.scrollX });
          return;
        }
        if (document.body.style.paddingBottom) document.body.style.paddingBottom = "";
        const panelRect = panel.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        const overflowBottom = targetRect.bottom - panelRect.bottom;
        const roomAbove = targetRect.top - panelRect.top;
        if (overflowBottom > 0) panel.scrollTop += Math.min(overflowBottom + 4, Math.max(0, roomAbove));
        if (typeof target.scrollIntoView === "function") target.scrollIntoView({ block: alignStart ? "start" : "nearest", inline: "nearest" });
        return;
      }
      panel.scrollTop = panel.scrollHeight;
      window.scrollTo(0, document.documentElement.scrollHeight);
    };
    pin();
    requestAnimationFrame(() => {
      syncOverflowCue();
      pin();
      requestAnimationFrame(() => {
        syncOverflowCue();
        pin();
      });
    });
    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(() => {
        syncOverflowCue();
        pin();
      });
      observer.observe(panel);
      if (host) observer.observe(host);
      setTimeout(() => observer.disconnect(), 1500);
    }
  };

  return { syncMoreBelowCue, topChromeBottom, scrollDialogueToNewestSection };
};
