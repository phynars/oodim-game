import { describe, expect, it, vi } from "vitest";
import { createChoiceOrchestrator } from "../orchestrators/choice-orchestrator.js";

// #3781: main.js hands the choice orchestrator grouped interfaces BY VALUE:
// the live game `state`, explicit `bindings` setters for the main.js `let`
// bindings choose writes, and plain values / stable callbacks for `choices`,
// `ui`, `persistence` and `episode`. No getters are needed.

const baseState = (overrides: Record<string, unknown> = {}) => ({
  story: {},
  scene: { beat: "packet-choice" },
  player: { id: "p1", name: "Wren", returnReason: null },
  packet: { delivered: false, route: null, sealed: true, deliveredAt: null },
  delivery: { id: "blue-packet", outcome: "unknown" },
  interaction: {},
  npcs: { io: { lastLine: "", lastLineMemoryRefs: [] }, orra: { memory: [] } },
  save: { revision: 0 },
  ...overrides,
});

const makeDeps = (state: ReturnType<typeof baseState>) => {
  const bindings = {
    setIoSecondPacketPointerChoiceId: vi.fn(),
    setIoSecondPacketResponseLine: vi.fn(),
    setOrraHasDialogueFloor: vi.fn(),
  };
  const persistence = {
    forceSave: vi.fn(async () => {}),
    markStateDirty: vi.fn(),
    persistAuthoritative: vi.fn(async () => true),
    publishState: vi.fn(),
  };
  const episode = {
    advance: vi.fn(async () => {}),
    beginEpisodeTwo: vi.fn(),
    buildOrraRecognitionMemoryFact: vi.fn(),
    deliverPacket: vi.fn(),
    publishEpisodeOneEndingToWindowGame: vi.fn(),
    resetSliceSave: vi.fn(),
    sessionId: "session-1",
    setBeat: vi.fn(),
  };
  const ui = {
    clearVisibleRouteSelections: vi.fn(),
    packetButton: null,
    renderText: vi.fn(),
    scrollDialogueToNewestSection: vi.fn(),
  };
  const choices = {
    ACT_TWO_DOOR_CHOICE_IDS: new Set<string>(),
    POST_ENDING_CHOICE_IDS: new Set<string>(),
    RECOGNITION_SETTLE_MS: 120,
    IO_RETURN_TONE_OPTIONS: [{ id: "curious" }],
    actionForOrraChoice: () => null,
    routeChoiceController: { input: { choose: () => false } },
    servedIoDialogue: {
      secondPacketAcknowledgement: () => ({
        choices: [
          { id: "accept-second-packet", response: "Second packet is yours." },
          { id: "ask-what-changed", response: "The seal changed." },
        ],
      }),
    },
  };
  return { state, bindings, choices, ui, persistence, episode };
};

describe("choice orchestrator interfaces", () => {
  it("restores the terminal beat through episode.setBeat and persistence.publishState", async () => {
    const deps = makeDeps(baseState({ story: { endingId: "ending-vigil" } }));
    const orchestrator = createChoiceOrchestrator(deps);

    await orchestrator.choose("stale-choice");

    expect(deps.episode.setBeat).toHaveBeenCalledWith("episode-one-ending");
    expect(deps.persistence.publishState).toHaveBeenCalledOnce();
  });

  it("reads ACT_TWO / POST_ENDING id sets passed directly as values", async () => {
    const deps = makeDeps(baseState({ story: { endingId: "ending-vigil" } }));
    deps.choices.POST_ENDING_CHOICE_IDS = new Set(["return-to-io"]);
    const orchestrator = createChoiceOrchestrator(deps);

    await orchestrator.choose("return-to-io");

    expect(deps.episode.setBeat).not.toHaveBeenCalled();
    expect(deps.episode.advance).toHaveBeenCalledOnce();
  });

  it("clears Orra's floor through the explicit binding setter", async () => {
    const state = baseState();
    const deps = makeDeps(state);
    deps.choices.routeChoiceController = { input: { choose: () => true } };
    const orchestrator = createChoiceOrchestrator(deps);

    await orchestrator.choose("acknowledge-kiosk");

    expect(deps.bindings.setOrraHasDialogueFloor).toHaveBeenCalledWith(false);
    expect(state).not.toHaveProperty("orraHasDialogueFloor");
  });

  it("writes Io's second-packet reply through binding setters and persists acceptance", async () => {
    const state = baseState({ scene: { beat: "io-next-job" } });
    const deps = makeDeps(state);
    const orchestrator = createChoiceOrchestrator(deps);

    await orchestrator.choose("accept-second-packet");

    expect(deps.bindings.setIoSecondPacketPointerChoiceId).toHaveBeenCalledWith("accept-second-packet");
    expect(deps.bindings.setIoSecondPacketResponseLine).toHaveBeenLastCalledWith("Second packet is yours.");
    expect(state.player).toMatchObject({ redTagAccepted: true, redTagFirstTap: "take-second-packet" });
    expect(state.delivery).toEqual({ id: "red-tag", outcome: "unknown" });
    expect(deps.ui.clearVisibleRouteSelections).toHaveBeenCalledOnce();
    expect(deps.persistence.forceSave).toHaveBeenCalledOnce();
    expect(deps.ui.renderText).toHaveBeenCalledOnce();
    expect(deps.persistence.publishState).toHaveBeenCalledOnce();
  });

  it("re-offers the round-two packet through episode and persistence callbacks", async () => {
    const state = baseState({ scene: { beat: "io-next-job" } });
    const deps = makeDeps(state);
    const orchestrator = createChoiceOrchestrator(deps);

    await orchestrator.choose("deliver-packet");

    expect(deps.bindings.setIoSecondPacketResponseLine).toHaveBeenCalledWith(null);
    expect(deps.episode.setBeat).toHaveBeenCalledWith("packet-offered");
    expect(deps.persistence.markStateDirty).toHaveBeenCalled();
    expect(deps.persistence.forceSave).toHaveBeenCalledOnce();
    expect(deps.episode.deliverPacket).not.toHaveBeenCalled();
  });

  it("delegates a first delivery to episode.deliverPacket", async () => {
    const deps = makeDeps(baseState());
    const orchestrator = createChoiceOrchestrator(deps);

    await orchestrator.choose("deliver-packet");

    expect(deps.episode.deliverPacket).toHaveBeenCalledWith("contract-input");
  });

  it("commits a settled return tone using the RECOGNITION_SETTLE_MS value", async () => {
    const state = baseState({
      scene: { beat: "io-return-recognition" },
      interaction: {
        pendingReturnReason: "curious",
        recognitionEnteredAt: performance.now() - 10_000,
      },
    });
    const deps = makeDeps(state);
    const orchestrator = createChoiceOrchestrator(deps);

    await orchestrator.choose("choose-return-tone");

    expect(state.player.returnReason).toBe("curious");
    expect(deps.episode.setBeat).toHaveBeenCalledWith("return-tone-choice");
    expect(deps.persistence.forceSave).toHaveBeenCalledOnce();
  });
});
