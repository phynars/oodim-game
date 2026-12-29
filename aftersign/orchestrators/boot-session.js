// AFTERSIGN boot/session composition orchestrator (#3748).
//
// This module owns the asynchronous boot session sequence while main.js keeps
// served-runtime construction and DOM discovery. All collaborators are injected
// so this factory has no module-level browser globals.
export function createBootSessionOrchestrator(deps) {
  const restore = async () => {
    const {
      createBootSession,
      playerId,
      readAuthoritativeSave,
      readPlayerMemory,
      slot,
      onSaveReadFailure,
    } = deps;
    const bootSession = createBootSession({
      playerId,
      readAuthoritativeSave,
      readPlayerMemory,
      slot,
      onSaveReadFailure,
    });
    const restored = await bootSession.restoreSave();
    return { bootSession, ...restored };
  };

  const configureContinuingSession = (isContinuingSession) => {
    if (!isContinuingSession) return;
    const { startScreenMessage, beginButton } = deps;
    startScreenMessage.textContent = "Continuing — Io remembers you and the delivery you left in motion.";
    beginButton.textContent = "Resume the shift";
  };

  const loadDurableIoMemory = (bootSession, onFailure) =>
    bootSession.loadDurableIoMemory(onFailure);

  return { restore, configureContinuingSession, loadDurableIoMemory };
}
