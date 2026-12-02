// Coordinates beat changes, scene-transition presentation, and dialogue routing.
// Runtime-specific story assets and DOM writers are injected by main.js so this
// module owns orchestration without duplicating authored copy or persistence.
export const createSceneOrchestrator = ({
  state,
  canonicalBeat,
  sceneIdForBeat,
  resolveAndPlayTransition,
  getTransitionRoot,
  prefersReducedMotion,
  markStateDirty,
  renderText,
  publishState,
  onBeatChanged,
}) => {
  let transitionHandle = null;

  const disposeTransition = () => {
    transitionHandle?.dispose();
    transitionHandle = null;
  };

  const playTransitionForBeatChange = (previousBeat, nextBeat) => {
    const previousScene = sceneIdForBeat(previousBeat);
    const nextScene = sceneIdForBeat(nextBeat);
    if (!previousScene || !nextScene || previousScene === nextScene) return null;
    const root = getTransitionRoot();
    if (!root) return null;
    disposeTransition();
    transitionHandle = resolveAndPlayTransition(
      { scene: previousScene },
      { scene: nextScene },
      { root, reducedMotion: prefersReducedMotion() },
    );
    return transitionHandle;
  };

  const setBeat = (beat) => {
    const nextBeat = canonicalBeat(beat);
    if (state.scene.beat !== nextBeat) {
      const previousBeat = state.scene.beat;
      state.scene.beat = nextBeat;
      onBeatChanged(nextBeat);
      markStateDirty();
      try {
        playTransitionForBeatChange(previousBeat, nextBeat);
      } catch {
        // Scene decoration must never prevent story progression.
      }
    }
    const nextNpcId = nextBeat === "io-return-recognition" ? "io" : null;
    if (state.story.currentNpcId !== nextNpcId) {
      state.story.currentNpcId = nextNpcId;
      markStateDirty();
    }
    renderText();
    publishState();
  };

  return {
    disposeTransition,
    playTransitionForBeatChange,
    setBeat,
  };
};
