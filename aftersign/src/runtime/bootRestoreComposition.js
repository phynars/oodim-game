import { loadAuthoritativeSaveAtBoot } from "./authoritativeBootRestore.js";

/**
 * Composes the served runtime's authoritative boot restore. Transport stays
 * injected so the entry point retains control of its browser boundary.
 */
export async function restoreServedBootSave({
  readAuthoritativeSave,
  slot,
  playerId,
  reportError = console.error,
}) {
  const reportBootReadFailure = (err) => {
    reportError(
      "[aftersign boot] readAuthoritativeSave failed — booting with empty state",
      { slot, playerId, error: err?.message ?? String(err) },
    );
  };

  return loadAuthoritativeSaveAtBoot({
    readAuthoritativeSave,
    slot,
    playerId,
    onFailure: reportBootReadFailure,
  });
}
