import { expect, test, type Page } from "@playwright/test";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

const PHONE_VIEWPORT = { width: 390, height: 844 } as const;
const WAIT_MS = 15_000;

async function waitForBeat(page: Page, beatId: string): Promise<void> {
  await expect(page.locator(`[data-beat-id="${beatId}"]`)).toBeVisible({
    timeout: WAIT_MS,
  });
}

async function tapChoice(page: Page, choiceId: string): Promise<void> {
  const control = page.locator(`button[data-choice-id="${choiceId}"]:not([disabled])`);
  await expect(control).toBeVisible({ timeout: WAIT_MS });
  await control.tap();
}

test.describe("first packet controls clear after delivery (#3350)", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  test("a delivered blue packet no longer presents its pending seal control at Io", async ({ page }) => {
    test.setTimeout(120_000);
    const slot = `packet-control-cleared-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    await waitForBeat(page, "packet-offered");

    // The player reaches packet choice and delivers through visible touch
    // controls; no window.__game input hooks are used to create the route.
    await page.locator('#offeredJobs button[data-offered-job-id="job-safe-delivery"]').tap();
    await page.locator("#packetButton").tap();
    await waitForBeat(page, "packet-choice");
    await expect(page.locator("#packetButton")).toBeVisible();
    await expect(page.locator("[data-aftersign-packet-choice-affordance]")).toBeVisible();
    await tapChoice(page, "deliver-packet");
    await waitForBeat(page, "packet-delivered");

    await expect(page.locator("#packetButton")).toBeHidden();
    await expect(page.locator("[data-aftersign-packet-choice-affordance]")).toHaveCount(0);

    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    await expect(page.locator("#packetButton")).toBeHidden();
    await expect(page.locator("[data-aftersign-packet-choice-affordance]")).toHaveCount(0);
  });
});
