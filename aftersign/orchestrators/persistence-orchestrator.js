import {
  createPersistHelpers,
  createStoragePersistence,
} from "../src/runtime/persistence.js";

// Keeps persistence mechanics out of the game composition root while callers
// retain player-visible recovery behavior as injected callbacks.
export const createPersistenceOrchestrator = ({
  storage,
  storageKey,
  state,
  slot,
  clone,
  markStateDirty,
  writeAuthoritativeSave,
  getRedTagDeliveredToThirdNpc,
  getLastSeenBucket,
  onAuthoritativeSaveFailure,
  onAuthoritativeSaveSuccess,
}) => {
  const { writeStored } = createStoragePersistence({ storage, storageKey });
  const persistence = createPersistHelpers({
    state,
    slot,
    clone,
    markStateDirty,
    writeStored,
    writeAuthoritativeSave,
    getRedTagDeliveredToThirdNpc,
    getLastSeenBucket,
  });

  const persistAuthoritative = async (options) => {
    const persisted = await persistence.persistAuthoritative(options);
    if (!persisted) {
      onAuthoritativeSaveFailure();
      return false;
    }
    await onAuthoritativeSaveSuccess();
    return true;
  };

  return {
    buildPersistPayload: persistence.buildPersistPayload,
    persist: persistence.persist,
    persistAuthoritative,
  };
};
