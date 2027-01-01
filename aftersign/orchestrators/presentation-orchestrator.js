// Presentation-only DOM wiring for the served AFTERSIGN surface.
// Dependencies are injected so this module neither owns game state nor audio.
import {
  createImpactBurstDomSync,
  createMusicButtonPresenter,
  observeHudClearance,
  wireMusicButton,
} from "./presentation-dom.js";
import { createBeatTextRenderer } from "./beat-text-renderer.js";

export const createPresentationOrchestrator = ({
  document,
  window,
  impactBurstOverlay,
  soundButton,
  getAudioController,
  getMusicState,
  // #3544: getters (and setters for main.js `let`s) over every main.js
  // binding renderText reads, resolved at call time.
  renderTextDeps: rt,
}) => {
  const syncImpactBurstDom = createImpactBurstDomSync({ document, impactBurstOverlay });
  const { syncMusicButton } = createMusicButtonPresenter({ soundButton });
  const wireSoundButton = wireMusicButton({
    soundButton,
    getAudioController,
    getMusicState,
    syncMusicButton,
  });
  const observeHudClearanceForPresentation = () => observeHudClearance({ document, window });

  // #3799: the beat/dialogue renderer lives in beat-text-renderer.js; this
  // module only composes the presentation pieces.
  const renderText = createBeatTextRenderer({ document, window, renderTextDeps: rt });

  return {
    syncImpactBurstDom,
    syncMusicButton,
    wireSoundButton,
    observeHudClearance: observeHudClearanceForPresentation,
    renderText,
  };
};
