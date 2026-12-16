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
    const swipeStart = { x, y, id: 2, radiusX: 4, radiusY: 4, force: 1 };
    const swipeEnd = { ...swipeStart, y: y - 100 };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [swipeStart] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [swipeEnd] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

    await expect(packet).toContainText("Seal intact. Your choice is locked");
    expect(await currentBeat(page)).toBe("packet-choice");
  });
});
