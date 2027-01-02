// AFTERSIGN boot/session composition orchestrator (#3748).
//
// This module owns the asynchronous boot session sequence while main.js keeps
// served-runtime construction and DOM discovery. All collaborators are injected
// so this factory has no module-level browser globals.
import { createBootScreenOrchestrator } from "./boot-screen.js";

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

// Composes the restore, start-screen, and durable-memory seams. Every browser
// boundary and every main-runtime binding is supplied by the caller.
export async function initializeBootSession(deps) {
  const bootSessionOrchestrator = createBootSessionOrchestrator(deps);
  const { bootSession, stored, bootLoadFailed, isContinuingSession } =
    await bootSessionOrchestrator.restore();
  bootSessionOrchestrator.configureContinuingSession(isContinuingSession);

  const bootScreenOrchestrator = createBootScreenOrchestrator(deps);
  const dismissStartScreen = () => bootScreenOrchestrator.dismissStartScreen();

  if (deps.navigator.webdriver === true && deps.params.get("start") !== "1") {
    dismissStartScreen();
  }

  const durableIoMemory = await bootSessionOrchestrator.loadDurableIoMemory(
    bootSession,
    deps.onPlayerMemoryReadFailure,
  );

  return {
    bootSession,
    stored,
    bootLoadFailed,
    isContinuingSession,
    durableIoMemory,
    bootScreenOrchestrator,
    dismissStartScreen,
  };
}
