import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
// #1358 refactor: `buildPersistPayload` moved verbatim to
// aftersign/src/runtime/persistence.js; the ask-for-next-job choice
// wiring and reload-restore branch still live in aftersign/main.js.
// Read both sources so each pinned assertion checks the module that
// actually owns it.
const mainSource = readFileSync(resolve(here, "../../../../aftersign/main.js"), "utf8");
// #3567 moved `choose` verbatim into the choice orchestrator, which reads
// main.js bindings through `deps.`; the choice pin reads both, `deps.` stripped.
const choiceSource = `${mainSource}\n${readFileSync(
  resolve(here, "../../../../aftersign/orchestrators/choice-orchestrator.js"),
  "utf8",
).replace(/\bdeps\./g, "")}`;
const saveHandlersSource = `${mainSource}\n${readFileSync(
  resolve(here, "../../../../aftersign/orchestrators/persistence-orchestrator.js"),
  "utf8",
).replace(/\bdeps\./g, "")}`;
const persistenceSource = readFileSync(
  resolve(here, "../../../../aftersign/src/runtime/persistence.js"),
  "utf8",
);

const extractBlock = (source: string, startNeedle: string, endNeedle: string) => {
  const start = source.indexOf(startNeedle);
  const end = source.indexOf(endNeedle, start + startNeedle.length);
  expect(start).toBeGreaterThanOrEqual(0);
  expect(end).toBeGreaterThan(start);
  return source.slice(start, end);
};

describe("io-next-job durability wiring", () => {
  it("stamps the parked next-job beat into every persisted payload", () => {
    const payloadBlock = extractBlock(
      persistenceSource,
      "const buildPersistPayload = ({ dirty = false } = {}) => ({",
      "const persist = ({ dirty = false } = {}) => {",
    );

    expect(payloadBlock).toContain("ioNextJob: buildIoNextJobDurabilityStamp({");
    expect(payloadBlock).toContain("beat: state.scene.beat");
    expect(payloadBlock).toContain("playerId: state.player.id");
    expect(payloadBlock).toContain("returnReason: state.player.returnReason");
    expect(payloadBlock).toContain("revision: state.save.revision");
  });

  it("force-saves immediately after the player asks Io for the next job", () => {
    const choiceBlock = extractBlock(
      choiceSource,
      "if (choiceId === \"ask-for-next-job\") {",
      "if (choiceId === \"return-to-orra\") {",
    );

    // #3789: the next-job beat can be set via the M-CONTINUE routing
    // contract (`mcontinueNextBeat(MCONTINUE_BEATS.RETURN_TONE)`, which
    // resolves to "io-next-job") or via the literal beat id.
    expect(choiceBlock).toMatch(
      /(?:setBeat|episode\.setBeat)\((?:"io-next-job"|MCONTINUE_BEATS\.NEXT_JOB|mcontinueNextBeat\(MCONTINUE_BEATS\.RETURN_TONE\))\);\s+await (?:forceSave|persistence\.forceSave)\(\);/,
    );
  });

  it("restores a matching parked stamp back to the next-job beat", () => {
    // #3568: reloadFromSave moved to persistence-orchestrator.js (deps.X).
    const reloadBlock = extractBlock(
      saveHandlersSource,
      "const ioNextJobStamp = saved.save && typeof saved.save === \"object\"",
      "// In-page reload of a delivered save must recognize the returning",
    );

    expect(reloadBlock).toContain("ioNextJobStamp.parked === true");
    expect(reloadBlock).toContain("ioNextJobStamp.beat === \"io-next-job\"");
    expect(reloadBlock).toContain("ioNextJobStamp.playerId === state.player.id");
    expect(reloadBlock).toContain("state.scene.beat = \"io-next-job\"");
    expect(reloadBlock).toContain("state.player.returnReason = ioNextJobStamp.returnReason");
  });
});
