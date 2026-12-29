import { afterEach, describe, expect, it, vi } from "vitest";
import {
  armIoReturnActionFeedback,
  attachIoReturnActionFeedback,
  IO_RETURN_ACTION_AUDIO,
  IO_RETURN_ACTION_FEEL,
  playIoReturnActionAudio,
} from "./ioReturnActionFeedback.js";

afterEach(() => {
  vi.useRealTimers();
  // Reset the shared AudioContext slot between tests so each test
  // gets a fresh injected fake.
  if (typeof globalThis !== "undefined") {
    delete (/** @type {any} */ (globalThis)).__aftersignAudioContext;
  }
});

describe("attachIoReturnActionFeedback", () => {
  it.each(["pointerup", "pointercancel"])("presses to 0.96, then releases and couples cues on %s", (releaseEvent) => {
    vi.useFakeTimers();
    const button = document.createElement("button");
    const haptic = vi.fn();
    const audio = vi.fn();
    const detach = attachIoReturnActionFeedback(button, { haptic, audio });

    button.dispatchEvent(new Event("pointerdown"));
    button.dispatchEvent(new Event("pointerdown"));
    expect(button.dataset.ioReturnActionFeedback).toBe("pressed");
    expect(button.dataset.ioReturnActionPressEnvelope).toBe("pressing");
    // PR #1889 (Soren, REQUEST_CHANGES): the transform is now composed
    // — lift + compression together — so this module is the SINGLE
    // owner of `style.transform` on these buttons. A companion
    // stylesheet marker used to try to add the lift separately, but
    // an inline write always beat it. Pinning the composed value here
    // catches any future drift where a second writer sneaks the
    // transform back to `scale(...)` alone and drops the sink.
    expect(button.style.transform).toBe(
      `translateY(${IO_RETURN_ACTION_FEEL.pressLiftPx}px) scale(${IO_RETURN_ACTION_FEEL.pressScale})`,
    );
    expect(button.style.getPropertyValue("--io-return-action-press-scale")).toBe("0.96");
    expect(button.style.getPropertyValue("--io-return-action-press-lift-px")).toBe(
      `${IO_RETURN_ACTION_FEEL.pressLiftPx}px`,
    );
    expect(button.style.transition).toContain(`${IO_RETURN_ACTION_FEEL.pressTransitionMs}ms`);

    button.dispatchEvent(new Event(releaseEvent));
    expect(button.dataset.ioReturnActionFeedback).toBe("released");
    // Return to identity clears BOTH channels in one write — no
    // dangling translateY(1px) after release.
    expect(button.style.transform).toBe("translateY(0) scale(1)");
    expect(button.style.transition).toContain(`${IO_RETURN_ACTION_FEEL.releaseDurationMs}ms`);
    expect(haptic).not.toHaveBeenCalled();
    expect(audio).not.toHaveBeenCalled();

    vi.advanceTimersByTime(IO_RETURN_ACTION_FEEL.couplingDelayMs - 1);
    expect(haptic).not.toHaveBeenCalled();
    expect(audio).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(haptic).toHaveBeenCalledTimes(1);
    expect(audio).toHaveBeenCalledTimes(1);

    detach();
  });
});

describe("Io return-action press envelope re-arm", () => {
  const pressAndRelease = (button) => {
    button.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    button.dispatchEvent(new Event("pointerup", { bubbles: true }));
  };

  it("per-node wrapper presses again after the hold clears the private marker", () => {
    vi.useFakeTimers();
    const button = document.createElement("button");
    const haptic = vi.fn();
    const detach = attachIoReturnActionFeedback(button, { haptic });

    pressAndRelease(button);
    expect(button.dataset.ioReturnActionPressEnvelope).toBe("pressing");
    vi.advanceTimersByTime(96);
    expect(button.hasAttribute("data-io-return-action-press-envelope")).toBe(false);

    button.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(button.dataset.ioReturnActionFeedback).toBe("pressed");
    expect(button.dataset.ioReturnActionPressEnvelope).toBe("pressing");
    button.dispatchEvent(new Event("pointerup", { bubbles: true }));
    vi.advanceTimersByTime(IO_RETURN_ACTION_FEEL.couplingDelayMs);
    expect(haptic).toHaveBeenCalledTimes(2);
    detach();
  });

  it("delegated production path uses the shared envelope, re-arms, and survives node replacement", () => {
    vi.useFakeTimers();
    const root = document.createElement("div");
    document.body.appendChild(root);
    const haptic = vi.fn();
    const audio = vi.fn();
    const detach = armIoReturnActionFeedback(root, { haptic, audio });

    const first = document.createElement("button");
    first.setAttribute("data-io-return-action-feedback-target", "");
    root.appendChild(first);

    first.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    // A duplicate down during the hold must not re-arm.
    first.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(first.dataset.ioReturnActionFeedback).toBe("pressed");
    expect(first.dataset.ioReturnActionPressEnvelope).toBe("pressing");
    first.dispatchEvent(new Event("pointercancel", { bubbles: true }));
    expect(first.dataset.ioReturnActionFeedback).toBe("released");
    vi.advanceTimersByTime(96);
    expect(first.hasAttribute("data-io-return-action-press-envelope")).toBe(false);
    expect(haptic).toHaveBeenCalledTimes(1);
    expect(audio).toHaveBeenCalledTimes(1);

    // Re-render replaces the node; the fresh node still participates.
    const second = document.createElement("button");
    second.setAttribute("data-io-return-action-feedback-target", "");
    root.replaceChild(second, first);
    pressAndRelease(second);
    expect(second.dataset.ioReturnActionFeedback).toBe("released");
    vi.advanceTimersByTime(IO_RETURN_ACTION_FEEL.couplingDelayMs);
    expect(haptic).toHaveBeenCalledTimes(2);

    // Untagged buttons are ignored.
    const other = document.createElement("button");
    root.appendChild(other);
    pressAndRelease(other);
    expect(other.dataset.ioReturnActionFeedback).toBeUndefined();

    detach();
    vi.advanceTimersByTime(200);
    pressAndRelease(second);
    vi.advanceTimersByTime(IO_RETURN_ACTION_FEEL.couplingDelayMs);
    expect(haptic).toHaveBeenCalledTimes(2);
    root.remove();
  });
});

// PR #1885 iter-6 (addressing Soren's REQUEST_CHANGES): the "audio"
// callback in prior iterations only wrote `lastCue` — no oscillator,
// no gain ramp, no scheduling on an AudioContext. This block proves
// `playIoReturnActionAudio()` schedules a REAL tone via WebAudio's
// oscillator + gain graph, using the frozen `IO_RETURN_ACTION_AUDIO`
// data table (165Hz / triangle / 120ms / peak gain 0.08 / 10ms
// attack). The sibling bar this PR must meet is
// `jobOfferConfirmAudio.js` (196Hz / triangle / 120ms) — an actual
// tone, scheduled on the shared context.

function createFakeAudioContext(overrides = {}) {
  const setValueAtTime = vi.fn();
  const linearRampToValueAtTime = vi.fn();
  const gainNode = {
    gain: { setValueAtTime, linearRampToValueAtTime },
    connect: vi.fn(),
  };
  const frequency = { setValueAtTime: vi.fn() };
  const oscillator = {
    type: null,
    frequency,
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  };
  const ctx = {
    state: overrides.state ?? "running",
    currentTime: overrides.currentTime ?? 100,
    destination: { __marker: "dest" },
    createOscillator: vi.fn(() => oscillator),
    createGain: vi.fn(() => gainNode),
    resume: vi.fn(() => Promise.resolve()),
  };
  return { ctx, oscillator, gainNode, frequency, setValueAtTime, linearRampToValueAtTime };
}

describe("playIoReturnActionAudio (real tone scheduling)", () => {
  it("schedules a 165Hz triangle-wave burst with the frozen envelope on the injected AudioContext", () => {
    const fake = createFakeAudioContext();
    const scheduled = playIoReturnActionAudio({ contextFactory: () => fake.ctx });
    expect(scheduled).toBe(true);

    // Oscillator was created and configured with the frozen params.
    expect(fake.ctx.createOscillator).toHaveBeenCalledTimes(1);
    expect(fake.oscillator.type).toBe(IO_RETURN_ACTION_AUDIO.waveform);
    expect(fake.frequency.setValueAtTime).toHaveBeenCalledWith(
      IO_RETURN_ACTION_AUDIO.frequencyHz,
      fake.ctx.currentTime,
    );

    // Gain ramp: 0 at start → peakGain at attack → 0.0001 at stop.
    const startAt = fake.ctx.currentTime;
    const attackAt = startAt + IO_RETURN_ACTION_AUDIO.attackMs / 1000;
    const stopAt = startAt + IO_RETURN_ACTION_AUDIO.durationMs / 1000;
    expect(fake.setValueAtTime).toHaveBeenCalledWith(0, startAt);
    expect(fake.linearRampToValueAtTime).toHaveBeenNthCalledWith(
      1,
      IO_RETURN_ACTION_AUDIO.peakGain,
      attackAt,
    );
    expect(fake.linearRampToValueAtTime).toHaveBeenNthCalledWith(2, 0.0001, stopAt);

    // Oscillator was connected through the gain node to the destination
    // and actually START/STOPped — the schedule is executed, not just
    // configured.
    expect(fake.oscillator.connect).toHaveBeenCalledWith(fake.gainNode);
    expect(fake.gainNode.connect).toHaveBeenCalledWith(fake.ctx.destination);
    expect(fake.oscillator.start).toHaveBeenCalledWith(startAt);
    expect(fake.oscillator.stop).toHaveBeenCalledWith(stopAt + 0.02);
  });

  it("resumes a suspended AudioContext before scheduling (autoplay-policy path)", () => {
    const fake = createFakeAudioContext({ state: "suspended" });
    const scheduled = playIoReturnActionAudio({ contextFactory: () => fake.ctx });
    expect(scheduled).toBe(true);
    expect(fake.ctx.resume).toHaveBeenCalledTimes(1);
    // Scheduling still happens — the tail plays as soon as the
    // context unlocks.
    expect(fake.oscillator.start).toHaveBeenCalledTimes(1);
  });

  it("returns false without throwing when no AudioContext is available", () => {
    const scheduled = playIoReturnActionAudio({ contextFactory: () => null });
    expect(scheduled).toBe(false);
  });

  it("reuses the cached shared AudioContext across calls", () => {
    const factory = vi.fn(() => createFakeAudioContext().ctx);
    const first = playIoReturnActionAudio({ contextFactory: factory });
    const second = playIoReturnActionAudio({ contextFactory: factory });
    expect(first).toBe(true);
    expect(second).toBe(true);
    // The factory is invoked only ONCE — the cached context on the
    // globalThis slot is reused on the second call. Cheaper than
    // constructing a new context per tap; also matches the sibling
    // failure-sting / job-offer-confirm discipline of one shared ctx.
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it("IO_RETURN_ACTION_AUDIO exports the frozen tone shape the sibling job-offer-confirm bar established", () => {
    // Same shape as `JOB_OFFER_CONFIRM_AUDIO` in
    // `aftersign/src/jobOfferConfirmAudio.js`: cue token,
    // frequencyHz, attackMs, durationMs, peakGain, waveform.
    expect(IO_RETURN_ACTION_AUDIO.cue).toBe("io-return-action");
    expect(typeof IO_RETURN_ACTION_AUDIO.frequencyHz).toBe("number");
    expect(IO_RETURN_ACTION_AUDIO.frequencyHz).toBeGreaterThan(0);
    expect(IO_RETURN_ACTION_AUDIO.waveform).toBe("triangle");
    expect(typeof IO_RETURN_ACTION_AUDIO.durationMs).toBe("number");
    expect(IO_RETURN_ACTION_AUDIO.durationMs).toBeGreaterThan(0);
    expect(typeof IO_RETURN_ACTION_AUDIO.peakGain).toBe("number");
    expect(IO_RETURN_ACTION_AUDIO.peakGain).toBeGreaterThan(0);
    expect(Object.isFrozen(IO_RETURN_ACTION_AUDIO)).toBe(true);
  });
});
