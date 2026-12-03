import { loadAuthoritativeSaveAtBoot } from "./authoritativeBootRestore.js";

// Owns AFTERSIGN's boot-session load for one visitor id: the
// authoritative-save restore and the player-memory read that selects Io's
// durable memory. `main.js` resolves the id, wires this module, and composes
// the results into the served `state`.
//
// The two reads stay separate steps so the entry keeps its boot order: the
// start screen is presented from the restored save before the player-memory
// read begins. Every browser boundary is injected — save and player-memory
// transports, console diagnostics — so this module has no DOM, console, or
// global coupling.
export const createBootSession = ({
  playerId,
  readAuthoritativeSave,
  readPlayerMemory,
  slot,
  onSaveReadFailure,
}) => {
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

  // An unavailable player-memory endpoint is reported through
  // `onUnavailable` and the runtime falls back to the save's memory (null).
  const loadDurableIoMemory = async (onUnavailable) => {
    const record = await readPlayerMemory({ playerId }).catch((error) => {
      onUnavailable(error);
      return { facts: {} };
    });
    return Array.isArray(record?.facts?.ioMemory) ? record.facts.ioMemory : null;
  };

  return { restoreSave, loadDurableIoMemory };
};
