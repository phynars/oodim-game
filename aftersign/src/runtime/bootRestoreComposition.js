import { loadAuthoritativeSaveAtBoot } from "./authoritativeBootRestore.js";

/**
 * Composes the served runtime's authoritative boot restore. Transport and
 * failure reporting stay injected so the entry point retains control of its
 * browser boundary (network + console diagnostics).
 */
export async function restoreServedBootSave({
  readAuthoritativeSave,
  slot,
  playerId,
  onFailure,
}) {
  return loadAuthoritativeSaveAtBoot({
    readAuthoritativeSave,
    slot,
    playerId,
    onFailure,
  });
}
