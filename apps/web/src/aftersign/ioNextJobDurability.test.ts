import { describe, expect, it, vi } from "vitest";
import { createChoiceOrchestrator } from "../../../../aftersign/orchestrators/choice-orchestrator.js";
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

  it("force-saves immediately after the player asks Io for the next job", async () => {
    // #3789: drive the real choice handler instead of matching its source.
    const calls: string[] = [];
    const state = {
      story: { endingId: null, maudBellArchiveEndingId: null },
      scene: { beat: "return-tone-choice" },
      player: { secondPacketHandoffAccepted: false },
      delivery: { id: "blue-packet", outcome: "unknown" },
      packet: { delivered: true },
      interaction: {},
      save: { revision: 0 },
    };
    const { choose } = createChoiceOrchestrator({
      state,
      bindings: { setOrraHasDialogueFloor: () => {} },
      choices: {
        ACT_TWO_DOOR_CHOICE_IDS: new Set(),
        POST_ENDING_CHOICE_IDS: new Set(),
        routeChoiceController: { input: { choose: () => false } },
        actionForOrraChoice: () => null,
      },
      ui: { packetButton: null },
      persistence: {
        forceSave: async () => {
          calls.push(`forceSave@${state.scene.beat}`);
        },
        publishState: () => calls.push("publishState"),
      },
      episode: {
        setBeat: (beat: string) => {
          calls.push(`setBeat:${beat}`);
          state.scene.beat = beat;
        },
      },
    });

    await choose("ask-for-next-job");

    expect(state.scene.beat).toBe("io-next-job");
    expect(calls.slice(0, 2)).toEqual([
      "setBeat:io-next-job",
      "forceSave@io-next-job",
    ]);
  });

  it("ignores ask-for-next-job before a return tone is chosen", async () => {
    const setBeat = vi.fn();
    const forceSave = vi.fn();
    const state = {
      story: { endingId: null, maudBellArchiveEndingId: null },
      scene: { beat: "io-return-recognition" },
      player: {},
      delivery: null,
      packet: null,
      interaction: {},
      save: { revision: 0 },
    };
    const { choose } = createChoiceOrchestrator({
      state,
      bindings: { setOrraHasDialogueFloor: () => {} },
      choices: {
        ACT_TWO_DOOR_CHOICE_IDS: new Set(),
        POST_ENDING_CHOICE_IDS: new Set(),
        routeChoiceController: { input: { choose: () => false } },
        actionForOrraChoice: () => null,
      },
      ui: { packetButton: null },
      persistence: { forceSave, publishState: () => {} },
      episode: { setBeat },
    });

    await choose("ask-for-next-job");

    expect(setBeat).not.toHaveBeenCalled();
    expect(forceSave).not.toHaveBeenCalled();
    expect(state.scene.beat).toBe("io-return-recognition");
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
