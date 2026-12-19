import { describe, expect, it, vi } from "vitest";
import { createPacketOrchestrator } from "../orchestrators/packet-orchestrator.js";

// #3543 / PR #3556 F2: behavior pins for the packet orchestrator extracted
// from aftersign/main.js. These run the moved bodies with injected deps, so a
// no-op or gutted method fails here, not just a missing name in the source.

const PACKET_OUTCOME = { UNKNOWN: "unknown", SEALED: "sealed", OPENED: "opened", CANCELLED: "cancelled" };
const PACKET_INTERACTION_OUTCOME = { UNKNOWN: "i-unknown", SEALED: "i-sealed", OPENED: "i-opened", CANCELLED: "i-cancelled" };

const makeOrchestrator = (overrides: Record<string, unknown> = {}) => {
  const state = {
    packet: { delivered: false, sealed: true },
    story: { firstPacketInteracted: false },
    delivery: { id: "blue" },
    interaction: { lastAction: null as string | null, packetIntentEvaluation: null as unknown },
    scene: { beat: "deliver-packet" },
    player: { secondAction: null as string | null },
  };
  const packetButton = { textContent: "", dataset: {} as Record<string, string> };
  const deps = {
    state,
    markStateDirty: vi.fn(),
    registerPacketChoice: vi.fn(({ outcome }: { outcome: string }) => ({
      accepted: true,
      feedback: { copy: outcome === PACKET_INTERACTION_OUTCOME.OPENED ? "opened" : "sealed" },
      packet: { sealed: outcome !== PACKET_INTERACTION_OUTCOME.OPENED },
      choiceId: `packet-${outcome}`,
    })),
    PACKET_OUTCOME,
    PACKET_INTERACTION_OUTCOME,
    playPacketChoiceIntentFeedback: vi.fn(),
    applyPacketFeedback: vi.fn((feedback: { copy?: string; fail?: boolean }, hooks: { applyButtonCopy?: (c: string) => void; triggerFailure?: () => void }) => {
      if (feedback?.copy) hooks.applyButtonCopy?.(feedback.copy);
      if (feedback?.fail) hooks.triggerFailure?.();
    }),
    applyPacketButtonCopy: vi.fn(),
    feedbackForPacketOutcome: vi.fn((next: string, prev: string) => ({
      fail: next === PACKET_INTERACTION_OUTCOME.CANCELLED && prev !== PACKET_INTERACTION_OUTCOME.CANCELLED,
    })),
    triggerFailureFeedback: vi.fn(),
    setBeat: vi.fn(),
    getPacketButton: () => packetButton,
    window: { matchMedia: () => ({ matches: false }) },
    ...overrides,
  };
  return { orch: createPacketOrchestrator(deps as never), deps, state, packetButton };
};

describe("createPacketOrchestrator", () => {
  it("commitPacketOutcome maps the outcome, updates state, writes copy and advances to packet-choice", () => {
    const { orch, deps, state, packetButton } = makeOrchestrator();
    orch.commitPacketOutcome(PACKET_OUTCOME.OPENED);

    expect(deps.registerPacketChoice).toHaveBeenCalledWith({ packet: state.packet, outcome: PACKET_INTERACTION_OUTCOME.OPENED });
    expect(state.story.firstPacketInteracted).toBe(true);
    expect(state.packet.sealed).toBe(false);
    expect(state.interaction.lastAction).toBe(`packet-${PACKET_INTERACTION_OUTCOME.OPENED}`);
    expect(deps.playPacketChoiceIntentFeedback).toHaveBeenCalledWith(packetButton, { reducedMotion: false });
    expect(deps.applyPacketButtonCopy).toHaveBeenCalledWith(packetButton, "opened");
    expect(deps.setBeat).toHaveBeenCalledWith("packet-choice");
  });

  it("commitPacketOutcome keeps the red-tag label instead of the generic copy", () => {
    const { orch, deps, state, packetButton } = makeOrchestrator();
    state.delivery.id = "red-tag";
    orch.commitPacketOutcome(PACKET_OUTCOME.SEALED);

    expect(deps.applyPacketButtonCopy).not.toHaveBeenCalled();
    expect(packetButton.textContent).toBe("Red tag — Saint Orra · Keep the seal");
    expect(packetButton.dataset.packetJob).toBe("red-tag");
    expect(packetButton.dataset.packetButtonCopyState).toBe("sealed");
  });

  it("commitPacketOutcome clears a stale second action on the io-next-job red-tag fork (#3068)", () => {
    const { orch, state } = makeOrchestrator();
    state.scene.beat = "io-next-job";
    state.player.secondAction = "listened";
    orch.commitPacketOutcome(PACKET_OUTCOME.SEALED);
    expect(state.player.secondAction).toBeNull();
  });

  it("commitPacketOutcome does nothing when the choice is not accepted", () => {
    const { orch, deps, state } = makeOrchestrator({
      registerPacketChoice: vi.fn(() => ({ accepted: false })),
    });
    orch.commitPacketOutcome(PACKET_OUTCOME.OPENED);
    expect(deps.setBeat).not.toHaveBeenCalled();
    expect(state.story.firstPacketInteracted).toBe(false);
  });

  it("maybeTriggerFailureFromOutcome fires the sting once on the transition into CANCELLED", () => {
    const { orch, deps } = makeOrchestrator();
    orch.maybeTriggerFailureFromOutcome(PACKET_OUTCOME.CANCELLED, "drift");
    orch.maybeTriggerFailureFromOutcome(PACKET_OUTCOME.CANCELLED, "release");
    expect(deps.triggerFailureFeedback).toHaveBeenCalledTimes(1);
    expect(deps.triggerFailureFeedback).toHaveBeenCalledWith("drift");

    orch.setLastOutcomeForFailure(PACKET_OUTCOME.UNKNOWN);
    orch.maybeTriggerFailureFromOutcome(PACKET_OUTCOME.CANCELLED, "again");
    expect(deps.triggerFailureFeedback).toHaveBeenCalledTimes(2);
  });

  it("records gesture samples and resets the log and stale evaluation", () => {
    const { orch, deps, state } = makeOrchestrator();
    orch.recordPacketGestureSample("press", { timeMs: 1, x: 2, y: 3, extra: true });
    orch.recordPacketGestureSample("release", { timeMs: 9, x: 4, y: 5 });
    expect(orch.getPacketGestureLog()).toEqual([
      { action: "press", timeMs: 1, x: 2, y: 3 },
      { action: "release", timeMs: 9, x: 4, y: 5 },
    ]);

    state.interaction.packetIntentEvaluation = { verdict: "open" };
    orch.resetPacketGestureLog();
    expect(orch.getPacketGestureLog()).toEqual([]);
    expect(state.interaction.packetIntentEvaluation).toBeNull();
    expect(deps.markStateDirty).toHaveBeenCalled();
  });
});
