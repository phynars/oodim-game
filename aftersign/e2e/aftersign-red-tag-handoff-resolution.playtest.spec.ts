import { expect, test, type Page } from "@playwright/test";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

const PHONE_VIEWPORT = { width: 390, height: 844 } as const;
const WAIT_MS = 15_000;

async function waitForBeat(page: Page, beat: string): Promise<void> {
  await expect(page.locator(`[data-beat-id="${beat}"]`)).toBeVisible({ timeout: WAIT_MS });
}

async function tapChoice(page: Page, choice: string): Promise<void> {
  const button = page.locator(`button[data-choice-id="${choice}"]:not([disabled])`);
  await expect(button).toBeVisible({ timeout: WAIT_MS });
  await button.tap();
}

async function reachRedTagHandoff(page: Page): Promise<void> {
  await waitForBeat(page, "packet-offered");
  await page.locator("#packetButton").tap();
  await waitForBeat(page, "packet-choice");
  await tapChoice(page, "acknowledge-kiosk");
  await tapChoice(page, "deliver-packet");
  await returnToIoAfterDelivery(page);
  await waitForBeat(page, "io-return-recognition");
  await page.locator('button[data-return-reason="blunt"]:not([disabled])').tap();
  await waitForBeat(page, "return-tone-choice");
  await tapChoice(page, "ask-for-next-job");
  await waitForBeat(page, "io-next-job");
}

test.describe("AFTERSIGN red-tag handoff", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  test("cannot deliver the red tag without visibly accepting it", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto(`/aftersign/?slot=red-tag-unaccepted-${Date.now()}`, { waitUntil: "load" });
    await reachRedTagHandoff(page);

    const packet = page.locator("#packetButton:not([disabled])");
    await expect(packet).toHaveText("Keep the seal");
    await packet.tap();
    await waitForBeat(page, "packet-choice");

    const delivery = page.locator('button[data-choice-id="deliver-packet"]:not([disabled])');
    await expect(delivery).toHaveText("Deliver red tag to Saint Orra");
    await delivery.tap();

    // `ask-for-next-job` arms the job identity but does not accept it. The
    // delivery tap must leave the player at the route question rather than
    // advancing to the return screen with an unchosen route.
    await waitForBeat(page, "packet-choice");
    await expect(page.locator('button[data-choice-id="acknowledge-kiosk"]:not([disabled])')).toBeVisible();
    await expect(page.locator("button[data-return-reason]")).toHaveCount(0);
  });

  test("a phone player sees Saint Orra's promised delivery and its resolution", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto(`/aftersign/?slot=red-tag-handoff-${Date.now()}`, { waitUntil: "load" });
    await reachRedTagHandoff(page);
    // #2790: Io may only recall the red tag as delivered after the visible
    // acceptance tap; without it the line would be a false memory.
    await tapChoice(page, "accept-second-packet");

    await expect(page.locator("#packetButton")).toHaveAttribute("data-packet-job", "red-tag");
    await page.locator("#packetButton").tap();
    await waitForBeat(page, "packet-choice");

    const delivery = page.locator('button[data-choice-id="deliver-packet"]:not([disabled])');
    await expect(delivery).toHaveText("Deliver red tag to Saint Orra");
    await delivery.tap();
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    await expect(page.locator("body")).toContainText("red tag reached Saint Orra");

    // The first return tone is a committed fork. The red-tag return belongs
    // to Saint Orra's handoff, so it must not re-offer any of that first
    // delivery's visible controls.
    const returnToneControls = page.locator("button[data-return-reason]");
    await expect(returnToneControls).toHaveCount(0);
    await expect(page.locator("#packetButton")).toBeHidden();
    await expect(page.locator("#orraPaybackAction:not([disabled])")).toBeVisible();
  });
});
