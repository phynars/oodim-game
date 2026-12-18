// Canonical registry for every job the offered-jobs flow may select.
// Each row carries the delivery projection used after the player accepts it.
export const AFTERSIGN_JOB_REGISTRY = Object.freeze({
  "job-safe-delivery": Object.freeze({ delivery: { id: "blue-packet", label: "Blue packet" } }),
  "job-sealed-return": Object.freeze({ delivery: { id: "blue-packet", label: "Blue packet" } }),
  "job-private-ledger": Object.freeze({ delivery: { id: "blue-packet", label: "Blue packet" } }),
  "job-night-transfer": Object.freeze({ delivery: { id: "night-transfer", label: "Night transfer" } }),
  "job-signed-receipt": Object.freeze({ delivery: { id: "signed-receipt", label: "Signed receipt" } }),
  "job-low-risk-errand": Object.freeze({ delivery: { id: "ledger", label: "Ledger" } }),
  "job-redemption-route": Object.freeze({ delivery: { id: "blue-packet", label: "Blue packet" } }),
  "job-wax-debt-repair": Object.freeze({ delivery: { id: "blue-packet", label: "Blue packet" } }),
});

export const AFTERSIGN_JOB_IDS = Object.freeze(Object.keys(AFTERSIGN_JOB_REGISTRY));

export function deliveryForAftersignJob(jobId) {
  return AFTERSIGN_JOB_REGISTRY[jobId]?.delivery ?? null;
}

/** Return false when a keyed job table omits a supported ID or adds an orphan. */
export function hasExactAftersignJobKeys(table) {
  if (!table || typeof table !== "object") return false;
  const keys = Object.keys(table);
  return (
    keys.length === AFTERSIGN_JOB_IDS.length &&
    AFTERSIGN_JOB_IDS.every((jobId) => Object.hasOwn(table, jobId))
  );
}
