// Issue #3791 — the daily playtest swiped on the Pac-Man canvas at phone
// size and the console logged "Ignored attempt to cancel a touchend event
// with cancelable false". That warning comes from `onTouchEnd` in
// src/game/input.ts calling preventDefault() on a touchend the browser had
// already handed to a native scroll (cancelable === false).
//
// This spec plays a swipe on the served canvas with real TouchEvents:
//   • a non-cancelable touchend must NOT be cancelled (no preventDefault
//     call, no "Ignored attempt" console warning) but still turns Pac;
//   • a cancelable touchend is still cancelled (synthetic click/scroll
//     suppression kept) and turns Pac.

import { expect, test } from "@playwright/test";

import type { GameState } from "../src/game/types";

declare global {
  interface Window {
    __pac?: GameState;
  }
}

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

type SwipeResult = { preventCalls: number; queued: string };

async function swipeUp(
  page: import("@playwright/test").Page,
  cancelable: boolean,
): Promise<SwipeResult> {
  return page.evaluate((endCancelable) => {
    const canvas = document.getElementById("game");
    if (!(canvas instanceof HTMLCanvasElement)) throw new Error("canvas must be served");
    const r = canvas.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y0 = r.top + r.height / 2;
    const y1 = y0 - 120;
    const mk = (cy: number) =>
      new Touch({ identifier: 1, target: canvas, clientX: x, clientY: cy });
    const start = mk(y0);
    canvas.dispatchEvent(
      new TouchEvent("touchstart", {
        bubbles: true,
        cancelable: true,
        touches: [start],
        targetTouches: [start],
        changedTouches: [start],
      }),
    );
    const end = mk(y1);
    const ev = new TouchEvent("touchend", {
      bubbles: true,
      cancelable: endCancelable,
      touches: [],
      targetTouches: [],
      changedTouches: [end],
    });
    let preventCalls = 0;
    const original = ev.preventDefault.bind(ev);
    ev.preventDefault = () => {
      preventCalls += 1;
      original();
    };
    canvas.dispatchEvent(ev);
    return { preventCalls, queued: String(window.__pac?.pac.queued) };
  }, cancelable);
}

test("a swipe whose touchend is non-cancelable turns Pac without cancelling it", async ({ page }) => {
  const warnings: string[] = [];
  page.on("console", (msg) => {
    if (/Ignored attempt to cancel a touchend/i.test(msg.text())) warnings.push(msg.text());
  });
  await page.goto("/");
  await page.waitForFunction(() => window.__pac !== undefined);
  // The swipe listener binds on engine start; wait for it to be live.
  await page.waitForFunction(() => document.getElementById("game") !== null);

  const result = await swipeUp(page, false);
  expect(result.queued, "the swipe must still queue a direction").toBe("up");
  expect(result.preventCalls, "a non-cancelable touchend must not be cancelled").toBe(0);
  expect(warnings).toEqual([]);
});

test("a swipe whose touchend is cancelable is still cancelled", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__pac !== undefined);

  const result = await swipeUp(page, true);
  expect(result.queued).toBe("up");
  expect(result.preventCalls, "cancelable swipe end keeps click/scroll suppression").toBe(1);
});
