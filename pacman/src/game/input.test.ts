// Issue #3791 — the daily playtest swiped on the Pac-Man canvas at phone
// size and the console logged "Ignored attempt to cancel a touchend event
// with cancelable false". That warning comes from `onTouchEnd` in
// input.ts calling preventDefault() on a touchend the browser had already
// handed to a native scroll (cancelable === false).
//
// Drives the real `bindInput` swipe handlers:
//   • a non-cancelable touchend must NOT be cancelled (no preventDefault
//     call) but still turns Pac;
//   • a cancelable touchend is still cancelled (synthetic click/scroll
//     suppression kept) and turns Pac.

import { describe, expect, it } from "vitest";

import { bindInput } from "./input";
import type { GameState } from "./types";

type Handler = (ev: unknown) => void;

function fakeTarget(): { el: HTMLElement; fire: (type: string, ev: unknown) => void } {
  const handlers = new Map<string, Handler[]>();
  const el = {
    addEventListener(type: string, fn: Handler) {
      handlers.set(type, [...(handlers.get(type) ?? []), fn]);
    },
    removeEventListener(type: string, fn: Handler) {
      handlers.set(type, (handlers.get(type) ?? []).filter((h) => h !== fn));
    },
  } as unknown as HTMLElement;
  return { el, fire: (type, ev) => (handlers.get(type) ?? []).forEach((h) => h(ev)) };
}

function swipeUp(cancelable: boolean): { preventCalls: number; queued: string } {
  const state = { pac: { dir: "none", queued: "none" } } as unknown as GameState;
  const win = { addEventListener() {}, removeEventListener() {} } as unknown as Window;
  const canvas = fakeTarget();
  const binding = bindInput(state, win, canvas.el);
  canvas.fire("touchstart", { touches: [{ clientX: 100, clientY: 400 }] });
  let preventCalls = 0;
  canvas.fire("touchend", {
    cancelable,
    changedTouches: [{ clientX: 100, clientY: 280 }],
    preventDefault: () => {
      preventCalls += 1;
    },
  });
  binding.dispose();
  return { preventCalls, queued: String(state.pac.queued) };
}

describe("pacman swipe touchend (#3791)", () => {
  it("does not cancel a non-cancelable touchend but still turns Pac", () => {
    expect(swipeUp(false)).toEqual({ preventCalls: 0, queued: "up" });
  });

  it("still cancels a cancelable touchend and turns Pac", () => {
    expect(swipeUp(true)).toEqual({ preventCalls: 1, queued: "up" });
  });
});
