import { expect, test, type Page } from "@playwright/test";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

const WAIT_MS = 10_000;
const COLD_START_MS = 60_000;

async function waitForBeat(page: Page, beatId: string): Promise<void> {
  await expect(page.locator(`[data-beat-id="${beatId}"]`)).toBeVisible({ timeout: WAIT_MS });
}

async function tapChoice(page: Page, choiceId: string): Promise<void> {
  const choice = page.locator(`button[data-choice-id="${choiceId}"]:not([disabled])`).first();
  await expect(choice).toBeVisible({ timeout: WAIT_MS });
  await choice.click();
}

test("a player-selected night transfer is the delivery shown by the next visible packet control", async ({ page }) => {
  test.setTimeout(COLD_START_MS);
  await page.goto(`/aftersign/?slot=night-transfer-delivery-${Date.now()}`, { waitUntil: "load" });
  await page.waitForFunction(
    () => (window as unknown as { __game?: { scene?: { ready?: boolean } } }).__game?.scene?.ready === true,
    undefined,
    { timeout: WAIT_MS },
  );
  await waitForBeat(page, "packet-offered");
  await page.locator("#job-offer-job-safe-delivery").click();
  await page.locator("#packetButton").click();
  await waitForBeat(page, "packet-choice");
  await tapChoice(page, "deliver-packet");
  await returnToIoAfterDelivery(page);
  await expect(page.locator('button[data-return-reason="kind"]:not([disabled])')).toBeVisible({ timeout: WAIT_MS });
  await page.locator('button[data-return-reason="kind"]:not([disabled])').click();
  await waitForBeat(page, "return-tone-choice");
  await tapChoice(page, "ask-for-next-job");
  await waitForBeat(page, "io-next-job");
  const viewNextJobs = page.getByRole("button", { name: "View next jobs" });
  await expect(viewNextJobs).toBeVisible({ timeout: WAIT_MS });
  await viewNextJobs.click();
  const offer = page.locator("#job-offer-job-night-transfer");
  await expect(offer).toBeVisible({ timeout: WAIT_MS });
  await offer.click();
  await expect(page.locator('button[data-choice-id="deliver-packet"]:not([disabled])').first()).toBeVisible({ timeout: WAIT_MS });
  await page.locator('button[data-choice-id="deliver-packet"]:not([disabled])').first().click();
  await expect(page.locator("#line")).toHaveText(
    "Done. Night transfer delivered by the side road. I set its mark beside your name. When you return, I will know the courier who carried it.",
  );
  await expect(page.locator("#packetButton")).toHaveText("Night transfer");
});
