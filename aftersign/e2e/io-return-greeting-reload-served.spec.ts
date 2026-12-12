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

// Shift the page's wall clock (Date only; timers and performance.now stay
// real) so the save lands in a chosen UTC day period, and the reload renders
// that bucket's greeting. Stays shifted across the reload.
async function shiftClockToUtcHour(page: Page, utcHour: number): Promise<void> {
  await page.addInitScript((hour: number) => {
    const RealDate = Date;
    const now = new RealDate();
    const target = new RealDate(now.getTime());
    target.setUTCHours(hour, 30, 0, 0);
    const offset = target.getTime() - now.getTime();
    class ShiftedDate extends RealDate {
      constructor(...args: unknown[]) {
        if (args.length === 0) super(RealDate.now() + offset);
        else super(...(args as [number]));
      }
      static now(): number {
        return RealDate.now() + offset;
      }
    }
    (window as unknown as { Date: DateConstructor }).Date = ShiftedDate as unknown as DateConstructor;
  }, utcHour);
}

const BUCKETS = [
  { bucket: "night", utcHour: 3, line: "Night kept the kiosk lit. You found it again." },
  { bucket: "morning", utcHour: 9, line: "Morning found you back at the kiosk. I noticed." },
  { bucket: "afternoon", utcHour: 15, line: "The afternoon shifted. You returned before it settled." },
  { bucket: "evening", utcHour: 21, line: "Evening again. The kiosk kept your place." },
] as const;

test.describe("a player-visible Io return greeting on served reload", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  for (const { bucket: expectedBucket, utcHour, line: expectedLine } of BUCKETS) {
  test(`is persisted and selected for a ${expectedBucket} return`, async ({ page }) => {
  test.setTimeout(90_000);
  await shiftClockToUtcHour(page, utcHour);
  const slot = `io-return-greeting-${expectedBucket}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await page.goto(`/aftersign/?slot=${slot}&player=${slot}`, { waitUntil: "load" });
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
  expect(bucket).toBe(expectedBucket);
  expect(greeting).toMatchObject({ id: `${expectedBucket}-return`, line: expectedLine });
  await expect(page.locator("#ioReturnGreetingLine")).toBeVisible();
  await expect(page.locator("#ioReturnGreetingLine")).toHaveText(expectedLine);
  await expect(page.locator("#ioReturnGreetingLine")).toHaveAttribute("data-greeting-id", `${expectedBucket}-return`);
  await expect(page.locator("#line")).toHaveText(packetAcknowledgment);
  });
  }
});
