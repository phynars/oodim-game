// Dialogue scroll and fixed-chrome coordination, moved verbatim from main.js
// (#3541). Dependencies are injected so the orchestration remains independent
// of the game module's DOM boot order.
export const createDialogueScrollOrchestrator = ({ document, window, getComputedStyle, ResizeObserver, requestAnimationFrame, setTimeout }) => {
  // #2800: the dialogue panel is a bounded scroll container (index.html
  // `.panel { max-height; overflow-y: auto }`). When a new section is
  // appended (Maud's Bell Archive name choices), keep it in view: scroll
  // the panel so the newest section's bottom edge is visible, now and on
  // every panel/section resize for a short settle window (the scene card
  // can still grow after the first frame, which a single rAF scroll misses).
  // #3205: the fixed scroll cue shows only while page content sits below the
  // fold, so it never covers the last controls once the player reaches them.
  const syncMoreBelowCue = () => {
    const root = document.scrollingElement || document.documentElement;
    const below = root.scrollHeight - window.innerHeight - window.scrollY;
    // The cue promises more controls, not merely a few trailing pixels of
    // card content. On the long next-job board the reset row fits at y=822 on
    // a 390x844 phone while the document still has harmless residual overflow.
    // Do not tell the player to scroll unless an enabled control is clipped.
    const clippedControl = [...document.querySelectorAll("button:not([disabled])")]
      .some((control) => control.getBoundingClientRect().bottom > window.innerHeight + 1);
    // #3301: treat a control whose bottom is more than 1px below the fold as
    // clipped, so the cue remains available for a genuinely hidden action.
    document.documentElement.dataset.moreBelow = String(below > 1 && clippedControl);
  };

  // Bottom edge (viewport px) of the fixed controls pinned over the top of the
  // page. Text scrolled above this line is under them.
  const topChromeBottom = () => {
    let bottom = 0;
    // Two separate selectors: a combined "a, b" literal reads as player copy
    // to the served-reach rendered-text rule.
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
      // #3020: the page scrolls, so overflow is the document's, not the card's.
      const root = document.scrollingElement || document.documentElement;
      panel.dataset.overflows = String(root.scrollHeight > window.innerHeight + 1);
      syncMoreBelowCue();
    };
    syncOverflowCue();
    const host = section || panel.lastElementChild;
    // Prefer the row of live choices inside the newest section: if the
    // section is taller than the card, its controls are what must show.
    const resolveTarget = () => {
      // A start-aligned reveal needs the new section itself, not its final
      // control row, so its heading is immediately readable on phones.
      if (alignStart) return host;
      // Do not keep route-specific control names here. The final enabled button
      // in the rendered section is the scroll anchor for its current content.
      const controls = host?.querySelectorAll?.("button:not([disabled])");
      const control = controls?.[controls.length - 1];
      return control?.parentElement || host;
    };
    const pin = () => {
      const target = resolveTarget();
      if (target && target.isConnected && panel.contains(target)) {
        if (alignStart) {
          // Scroll only the page: scrollIntoView would also scroll clipped
          // HUD ancestors and push the card's top above the document top.
          // #3500: with clearTopChrome the section starts below the fixed top
          // controls (release notes / sound), not under them. Both values are
          // viewport coordinates; scrollY turns the result into a page offset.
          const chromeBottom = clearTopChrome ? topChromeBottom() : 0;
          let offset = chromeBottom + 8;
          // #3639: drop any spacing a previous pin added (see below).
          panel.querySelectorAll("[data-aftersign-chrome-gap]").forEach((el) => {
            el.style.marginTop = "";
            delete el.dataset.aftersignChromeGap;
          });
          if (clearTopChrome) {
            // #3639: a control just above the pinned section (View next jobs
            // above the vigil tray) landed in the fixed top band, on top of
            // the Release notes button. Lower the pin so that control sits
            // just below the fixed controls, and add the same space above it
            // so the older controls above it stay off the top of the screen.
            const targetTop = target.getBoundingClientRect().top;
            let straddler = null;
            let shift = 0;
            panel.querySelectorAll("button").forEach((button) => {
              if (button.hidden || target.contains(button)) return;
              if (getComputedStyle(button).display === "none") return;
              const rect = button.getBoundingClientRect();
              if (rect.height === 0) return;
              const topAfter = rect.top - targetTop + offset;
              const bottomAfter = rect.bottom - targetTop + offset;
              if (bottomAfter > 0 && topAfter < chromeBottom + 8) {
                const need = chromeBottom + 8 - topAfter;
                if (need > shift) { shift = need; straddler = button; }
              }
            });
            if (straddler && offset + shift <= window.innerHeight / 2) {
              straddler.style.marginTop = `${Math.ceil(shift)}px`;
              straddler.dataset.aftersignChromeGap = "true";
              offset += Math.ceil(shift);
            }
          }
          const top = Math.max(0, window.scrollY + target.getBoundingClientRect().top - offset);
          // The card is bottom-anchored, so the page may lack scroll room to
          // lift the heading. Add it below the HUD, never inside the panel:
          // growing the 3D-transformed panel pushes its top above the page.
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
        if (overflowBottom > 0) {
          panel.scrollTop += Math.min(overflowBottom + 4, Math.max(0, roomAbove));
        }
        // #3020: the panel no longer scrolls on its own; the page does. Bring
        // the newest section into the viewport by page scroll too.
        if (typeof target.scrollIntoView === "function") {
          target.scrollIntoView({ block: alignStart ? "start" : "nearest", inline: "nearest" });
        }
        return;
      }
      panel.scrollTop = panel.scrollHeight;
      window.scrollTo(0, document.documentElement.scrollHeight);
    };
    pin();
    // #3205: toggle the scroll cue BEFORE each pin — showing it after the
    // pin shifts the controls below it and leaves them clipped at the edge.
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
