import { describe, expect, it, vi } from "vitest";
import { createChoiceOrchestrator } from "../orchestrators/choice-orchestrator.js";

// #3781: main.js hands the choice orchestrator grouped interfaces. The
// `state` group carries the live game `state` object plus getters/setters
// for main.js `let` bindings; the orchestrator must read game fields from
// `state.state` and write bindings through the group's setters.
describe("choice orchestrator interfaces", () => {
  it("uses the state, choices, persistence, UI, and episode interfaces for a terminal choice", async () => {
    const setBeat = vi.fn();
    const publishState = vi.fn();
    const gameState = {
      story: { endingId: "ending-vigil" },
      scene: { beat: "packet-choice" },
    };
    const orchestrator = createChoiceOrchestrator({
      state: { state: gameState },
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

  it("writes main.js bindings through the state interface, not onto game state", async () => {
    let floor = true;
    const gameState = {
      story: {},
      scene: { beat: "packet-choice" },
    };
    const orchestrator = createChoiceOrchestrator({
      state: {
        get state() {
          return gameState;
        },
        get orraHasDialogueFloor() {
          return floor;
        },
        set orraHasDialogueFloor(value) {
          floor = value;
        },
      },
      choices: {
        ACT_TWO_DOOR_CHOICE_IDS: new Set(),
        POST_ENDING_CHOICE_IDS: new Set(),
        routeChoiceController: { input: { choose: () => true } },
      },
      ui: {},
      persistence: {},
      episode: {},
    });

    await orchestrator.choose("acknowledge-kiosk");

    expect(floor).toBe(false);
    expect(gameState).not.toHaveProperty("orraHasDialogueFloor");
  });
});
