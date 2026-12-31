import { describe, expect, it, vi } from "vitest";
import { createChoiceOrchestrator } from "../../../../aftersign/orchestrators/choice-orchestrator.js";

describe("choice orchestrator interfaces", () => {
  it("uses the state, choices, persistence, UI, and episode interfaces for a terminal choice", async () => {
    const setBeat = vi.fn();
    const publishState = vi.fn();
    const state = {
      story: { endingId: "ending-vigil" },
      scene: { beat: "packet-choice" },
    };
    const orchestrator = createChoiceOrchestrator({
      state,
      choices: {
        ACT_TWO_DOOR_CHOICE_IDS: new Set(),
        POST_ENDING_CHOICE_IDS: new Set(),
      },
      ui: {},
      persistence: { publishState },
      episode: { setBeat },
    });

    await orchestrator.choose("stale-choice");

    expect(setBeat).toHaveBeenCalledWith("episode-one-ending");
    expect(publishState).toHaveBeenCalledOnce();
  });
});
