import { loadAuthoritativeSaveAtBoot } from "./authoritativeBootRestore.js";

// Owns AFTERSIGN's boot-session load: the visitor identity, the
// authoritative-save restore, and the player-memory read that selects Io's
// durable memory. `main.js` only wires it and composes the results into the
// served `state`.
//
// The two reads stay separate steps so the entry keeps its boot order: the
// start screen is presented from the restored save before the player-memory
// read begins. Every browser boundary is injected — identity storage, save
// and player-memory transports, console diagnostics — so this module has no
// DOM, console, or global coupling.
export const createBootSession = ({
  resolvePlayerId,
  readAuthoritativeSave,
  readPlayerMemory,
  slot,
  onSaveReadFailure,
  onPlayerMemoryUnavailable,
}) => {
  const playerId = resolvePlayerId().id;

  // A cold slot resolves to null (server 404) and keeps the downstream null
  // guard; a real transport failure is reported and sets `bootLoadFailed`,
  // the player-reachable path to the load-failure notice (#2819).
  const restoreSave = async () => {
    const { stored, bootLoadFailed } = await loadAuthoritativeSaveAtBoot({
      readAuthoritativeSave,
      slot,
      playerId,
      onFailure: (error) => onSaveReadFailure(error, { slot, playerId }),
    });
    return { stored, bootLoadFailed, isContinuingSession: stored !== null };
  };

  // Recognition facts are owned by player-memory, independently of the full
  // authoritative save. An unavailable endpoint never blocks a playable boot:
  // it is reported and the runtime falls back to the save's memory (null).
  const loadDurableIoMemory = async () => {
    const record = await readPlayerMemory({ playerId }).catch((error) => {
      onPlayerMemoryUnavailable(error);
      return { facts: {} };
    });
    return Array.isArray(record?.facts?.ioMemory) ? record.facts.ioMemory : null;
  };

  return { playerId, restoreSave, loadDurableIoMemory };
};
