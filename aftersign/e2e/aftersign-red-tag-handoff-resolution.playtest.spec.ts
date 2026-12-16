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

  test("a routeless red-tag delivery is not credited with the blue packet's route (#3513)", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto(`/aftersign/?slot=red-tag-routeless-${Date.now()}`, { waitUntil: "load" });
    await waitForBeat(page, "packet-offered");
    await page.locator("#job-offer-job-safe-delivery").tap();
    await page.locator("#packetButton").tap();
    await waitForBeat(page, "packet-choice");
    // The blue packet runs a route; the red tag below runs none.
    const shortcut = page.locator(
      '#routeRiskChoice button[data-aftersign-tap-choice="take-the-long-way"]:not([disabled])',
    ).first();
    await expect(shortcut).toBeVisible({ timeout: WAIT_MS });
    await shortcut.tap();
    await expect(shortcut).toBeHidden({ timeout: WAIT_MS });
    await tapChoice(page, "acknowledge-kiosk");
    await tapChoice(page, "deliver-packet");
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    await page.locator('button[data-return-reason="evasive"]:not([disabled])').tap();
    await waitForBeat(page, "return-tone-choice");
    await tapChoice(page, "ask-for-next-job");
    await waitForBeat(page, "io-next-job");

    // Keep the seal, then deliver without picking a listen option or route.
    const packet = page.locator("#packetButton:not([disabled])");
    await expect(packet).toHaveText("Keep the seal");
    await packet.tap();
    await waitForBeat(page, "packet-choice");
    const delivery = page.locator('button[data-choice-id="deliver-packet"]:not([disabled])');
    await expect(delivery).toHaveText("Deliver red tag to Saint Orra");
    // The fork heading asks the delivery question, not the spent return
    // question left over from the blue packet's return beat.
    const forkHeading = page.locator("#routeChoice .route-choice-label");
    await expect(forkHeading).toBeVisible();
    await expect(forkHeading).toHaveText("Before delivery: did you listen to Io?");
    await expect(page.locator("#routeChoice")).not.toContainText("How do you return to Io?");
    // The route tray offers the red tag's own routes under its own heading,
    // with no route preselected and none of the blue packet's route labels.
    const routeTray = page.locator("#routeRiskChoice");
    await expect(routeTray.locator(".route-choice-label")).toHaveText("Delivery route");
    await expect(routeTray).toHaveAttribute("data-render-signature", /^red-tag\|/);
    await expect(routeTray.locator("button").first()).toBeVisible();
    await expect(routeTray.locator('button[aria-pressed="true"]')).toHaveCount(0);
    await expect(routeTray.locator("[data-aftersign-route-memory-confirmation]")).toHaveCount(0);
    await expect(routeTray).not.toContainText("Lit stair");
    await expect(routeTray).not.toContainText("Cut past the bell rope");
    await delivery.tap();

    await waitForBeat(page, "packet-delivered");
    const line = page.locator("#line");
    await expect(line).toContainText("Red tag delivered to Saint Orra");
    await expect(line).not.toContainText("The ledger marks you");
    // Once delivered, neither the delivery fork nor the route list lingers.
    await expect(routeTray).toBeHidden();
    await expect(page.locator("#routeChoice")).not.toContainText("How do you return to Io?");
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
