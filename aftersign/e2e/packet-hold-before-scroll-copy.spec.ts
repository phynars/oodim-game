import { expect, test, type Page } from "@playwright/test";

const PHONE_VIEWPORT = { width: 390, height: 844 } as const;
const WAIT_MS = 15_000;

type Snapshot = { scene?: { beat?: string } };

declare global {
  interface Window {
    __game?: { getSnapshot?: () => Snapshot };
  }
}

async function reachPacketOffer(page: Page): Promise<void> {
  await page.goto(`/aftersign/?slot=packet-hold-copy-${Date.now()}`, { waitUntil: "load" });
  await page.waitForFunction(() => Boolean(window.__game?.getSnapshot), undefined, { timeout: WAIT_MS });
  await expect(page.locator('[data-beat-id="packet-offered"]')).toBeVisible({ timeout: WAIT_MS });
}

async function currentBeat(page: Page): Promise<string | undefined> {
  return page.evaluate(() => window.__game?.getSnapshot?.().scene?.beat);
}

test.describe("AFTERSIGN packet hold-before-scroll clarification (#3506)", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  test("the visible packet copy explains that the reported stationary hold locks before a later scroll", async ({ page }) => {
    await reachPacketOffer(page);
    const packet = page.locator("#packetButton");
    await expect(packet).toBeVisible({ timeout: WAIT_MS });
    await expect(packet).toContainText("Holding still locks it too");
    const box = await packet.boundingBox();
    if (!box) throw new Error("Visible packet offer has no layout box");

    const x = 195;
    const y = 370;
    expect(x).toBeGreaterThanOrEqual(box.x);
    expect(x).toBeLessThanOrEqual(box.x + box.width);
    expect(y).toBeGreaterThanOrEqual(box.y);
    expect(y).toBeLessThanOrEqual(box.y + box.height);

    const cdp = await page.context().newCDPSession(page);
    const point = { x, y, id: 1, radiusX: 4, radiusY: 4, force: 1 };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    // allowed: the 1.5 s stationary hold duration is the gesture under test (#3506)
    await page.waitForTimeout(1500);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

    await expect(packet).toContainText("Seal intact. Your choice is locked", { timeout: WAIT_MS });
    expect(await currentBeat(page)).toBe("packet-choice");

    // Replay the report's later upward touch swipe. The commit assertion above
    // precedes this gesture, so this proves the swipe did not cause the lock.
    // The swipe-only case on a fresh, unlocked packet is covered by the next test.
    const swipeStart = { x, y, id: 2, radiusX: 4, radiusY: 4, force: 1 };
    const swipeEnd = { ...swipeStart, y: y - 100 };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [swipeStart] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [swipeEnd] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

    await expect(packet).toContainText("Seal intact. Your choice is locked");
    expect(await currentBeat(page)).toBe("packet-choice");
  });

  test("a swipe-up alone on a fresh packet, on and off #packetButton, leaves the choice open", async ({ page }) => {
    await reachPacketOffer(page);
    const packet = page.locator("#packetButton");
    await expect(packet).toBeVisible({ timeout: WAIT_MS });
    await expect(packet).toContainText("Holding still locks it too");
    const box = await packet.boundingBox();
    if (!box) throw new Error("Visible packet offer has no layout box");

    const cdp = await page.context().newCDPSession(page);
    async function swipeUp(x: number, y: number, id: number): Promise<void> {
      const start = { x, y, id, radiusX: 4, radiusY: 4, force: 1 };
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] });
      for (let step = 1; step <= 5; step += 1) {
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ ...start, y: y - step * 20 }],
        });
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }

    // Swipe-up starting on the packet itself.
    const onX = Math.round(box.x + box.width / 2);
    const onY = Math.round(box.y + box.height / 2);
    await swipeUp(onX, onY, 11);

    // Swipe-up starting outside the packet's box (below it if room, else above).
    const offX = onX;
    const below = box.y + box.height + 40;
    const offY = Math.round(below < PHONE_VIEWPORT.height - 10 ? below : Math.max(10, box.y - 140));
    expect(offY < box.y || offY > box.y + box.height).toBe(true);
    await swipeUp(offX, offY, 12);

    // Give any deferred hold/commit timer longer than a stationary hold to fire.
    // allowed: must outlast the stationary-hold commit window to prove no lock (#3506)
    await page.waitForTimeout(2000);

    await expect(packet).not.toContainText("Seal intact");
    await expect(packet).not.toContainText("Seal broken");
    expect(await currentBeat(page)).not.toBe("packet-choice");
  });
});
