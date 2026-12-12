import { expect, test, type Page } from "@playwright/test";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

const WAIT_MS = 15_000;

async function waitForReady(page: Page): Promise<void> {
  await page.waitForFunction(
    () => (window as unknown as { __game?: { scene?: { ready?: boolean } } }).__game?.scene?.ready === true,
    undefined,
    { timeout: WAIT_MS },
  );
}

async function waitForBeat(page: Page, beat: string): Promise<void> {
  await expect(page.locator(`[data-beat-id="${beat}"]`)).toBeVisible({ timeout: WAIT_MS });
}

async function tapChoice(page: Page, id: string): Promise<void> {
  const choice = page.locator(`button[data-choice-id="${id}"]:not([disabled])`);
  await expect(choice).toBeVisible({ timeout: WAIT_MS });
  await choice.tap();
}

test.describe("a player-visible Io return greeting on served reload", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("is persisted and selected", async ({ page }) => {
  test.setTimeout(90_000);
  const slot = `io-return-greeting-${Date.now()}`;
  await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
  await waitForReady(page);
  await waitForBeat(page, "packet-offered");
  await page.locator("#packetButton").tap();
  await waitForBeat(page, "packet-choice");
  await tapChoice(page, "acknowledge-kiosk");
  await tapChoice(page, "deliver-packet");
  await returnToIoAfterDelivery(page);
  await waitForBeat(page, "io-return-recognition");
  const packetAcknowledgment = (await page.locator("#line").textContent())?.trim() ?? "";
  expect(packetAcknowledgment).toContain("blue seal unbroken");

  await page.reload({ waitUntil: "load" });
  await waitForReady(page);
  await returnToIoAfterDelivery(page);
  await waitForBeat(page, "io-return-recognition");

  const greeting = await page.evaluate(() => window.__game?.npcs.io.returnGreeting ?? null);
  const bucket = await page.evaluate(() => window.__game?.save.lastSeenBucket ?? null);
  expect(["night", "morning", "afternoon", "evening"]).toContain(bucket);
  expect(greeting).toMatchObject({ id: expect.any(String), line: expect.any(String) });
  await expect(page.locator("#ioReturnGreetingLine")).toHaveText(greeting.line);
  await expect(page.locator("#ioReturnGreetingLine")).toHaveAttribute("data-greeting-id", greeting.id);
  await expect(page.locator("#line")).toHaveText(packetAcknowledgment);
  });
});
