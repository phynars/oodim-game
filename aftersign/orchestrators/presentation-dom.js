// Stateless DOM-only presentation helpers. Game state remains owned by callers.
export const createImpactBurstDomSync = ({ document, impactBurstOverlay }) => (particles) => {
  if (!impactBurstOverlay) return;
  const children = impactBurstOverlay.children;
  while (children.length < particles.length) {
    const node = document.createElement("div");
    node.className = "impact-burst-particle";
    impactBurstOverlay.appendChild(node);
  }
  while (children.length > particles.length) {
    impactBurstOverlay.removeChild(children[children.length - 1]);
  }
  for (let i = 0; i < particles.length; i += 1) {
    const particle = particles[i];
    const node = children[i];
    node.style.transform = `translate3d(${particle.x}px, ${particle.y}px, 0) scale(${particle.scale})`;
    node.style.opacity = String(particle.alpha);
  }
};

export const createMusicButtonPresenter = ({ soundButton }) => {
  const syncMusicButton = ({ started, muted }) => {
    if (!soundButton) return;
    const label = started ? (muted ? "Unmute music" : "Mute music") : "Enable music";
    soundButton.textContent = label;
    soundButton.setAttribute("aria-label", label);
  };

  return { syncMusicButton };
};

export const wireMusicButton = ({ soundButton, getAudioController, getMusicState, syncMusicButton }) => {
  let soundButtonHandler = null;
  let soundButtonPendingClick = false;
  soundButton?.addEventListener("click", () => {
    if (soundButtonHandler) soundButtonHandler();
    else soundButtonPendingClick = true;
  });

  return () => {
    soundButtonHandler = () => {
      const controller = getAudioController();
      if (getMusicState().musicStarted) void controller.toggleMusic();
      else void controller.enableMusic().then((started) => {
        if (started) syncMusicButton({ started: true, muted: false });
      });
    };
    if (soundButtonPendingClick) {
      soundButtonPendingClick = false;
      soundButtonHandler();
    }
  };
};

export const observeHudClearance = ({ document, window }) => {
  const hud = document.querySelector(".hud");
  if (!hud || typeof window.ResizeObserver !== "function") return;
  const applyHudClearance = (heightPx) => {
    document.documentElement.style.setProperty("--aftersign-hud-height", `${Math.ceil(heightPx)}px`);
  };
  applyHudClearance(hud.offsetHeight);
  new window.ResizeObserver((entries) => {
    for (const entry of entries) {
      const boxSize = entry.borderBoxSize?.[0];
      applyHudClearance(boxSize ? boxSize.blockSize : entry.target.offsetHeight);
    }
  }).observe(hud);
};
