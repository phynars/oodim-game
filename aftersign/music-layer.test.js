import assert from "node:assert/strict";
import test from "node:test";
import { createAftersignMusicLayer } from "./music-layer.js";

const withFakeTimers = (run) => {
  const originalSetTimeout = globalThis.setTimeout;
  const originalClearTimeout = globalThis.clearTimeout;
  const timers = new Map();
  let nextId = 0;
  globalThis.setTimeout = (callback) => {
    const id = ++nextId;
    timers.set(id, callback);
    return id;
  };
  globalThis.clearTimeout = (id) => timers.delete(id);
  try {
    run({ runNext: () => {
      const next = timers.entries().next().value;
      if (!next) return false;
      const [id, callback] = next;
      timers.delete(id);
      callback();
      return true;
    }, timerCount: () => timers.size });
  } finally {
    globalThis.setTimeout = originalSetTimeout;
    globalThis.clearTimeout = originalClearTimeout;
  }
};

const createContext = () => {
  const oscillators = [];
  const gain = () => ({
    gain: { value: 0, cancelScheduledValues() {}, setValueAtTime() {}, setTargetAtTime() {}, exponentialRampToValueAtTime() {} },
    connect() { return this; },
  });
  return {
    currentTime: 1,
    createGain: gain,
    createOscillator() {
      const oscillator = { frequency: { value: 0 }, connect() { return this; }, start() {}, stop() {} };
      oscillators.push(oscillator);
      return oscillator;
    },
    oscillators,
  };
};

test("muting cancels music scheduling and unmuting creates one scheduler", () => withFakeTimers(({ runNext, timerCount }) => {
  const audioContext = createContext();
  const music = createAftersignMusicLayer({ audioContext, destination: {} });
  music.start();
  const initialOscillators = audioContext.oscillators.length;
  assert.equal(timerCount(), 1);

  music.setMuted(true);
  assert.equal(timerCount(), 0);
  assert.equal(runNext(), false);
  assert.equal(audioContext.oscillators.length, initialOscillators);

  music.setMuted(false);
  assert.equal(timerCount(), 1);
  music.setMuted(false);
  assert.equal(timerCount(), 1);
  assert.equal(runNext(), true);
  assert.equal(timerCount(), 1);

  music.stop();
  assert.equal(timerCount(), 0);
  music.start();
  assert.equal(audioContext.oscillators.length > initialOscillators, true);
  assert.equal(timerCount(), 1);
}));
