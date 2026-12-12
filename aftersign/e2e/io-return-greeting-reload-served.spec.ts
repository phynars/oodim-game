import { expect, test, type Page } from "@playwright/test";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";
import { playSteps } from "./helpers/route";
import { packetDelivered } from "./helpers/routes";

const WAIT_MS = 15_000;

async function tapChoice(page: Page, id: string): Promise<void> {
  const choice = page.locator(`button[data-choice-id="${id}"]:not([disabled])`);
  await expect(choice).toBeVisible({ timeout: WAIT_MS });
  await choice.tap();
}

// Shift the page's wall clock (Date only; timers and performance.now stay
// real) to a chosen UTC hour on every later load. Calls stack: each script
// wraps the Date the previous one installed and re-targets it, so calling
// this again before page.reload() moves the reloaded page's clock to a new
// UTC hour while the first session keeps the hour it played under.
async function shiftClockToUtcHour(page: Page, utcHour: number): Promise<void> {
  await page.addInitScript((hour: number) => {
    const BaseDate = Date;
    const now = new BaseDate();
    const target = new BaseDate(now.getTime());
    target.setUTCHours(hour, 30, 0, 0);
    const offset = target.getTime() - now.getTime();
    class ShiftedDate extends BaseDate {
      constructor(...args: unknown[]) {
        if (args.length === 0) super(BaseDate.now() + offset);
        else super(...(args as [number]));
      }
      static now(): number {
        return BaseDate.now() + offset;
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

  for (const [index, { bucket: savedBucket, utcHour, line: savedLine }] of BUCKETS.entries()) {
    // The reload runs two buckets later, so a boot that read the live clock
    // instead of the stored save.lastSeenBucket renders a different greeting.
    const reload = BUCKETS[(index + 2) % BUCKETS.length];

    test(`selects the persisted ${savedBucket} bucket on a ${reload.bucket} reload`, async ({ page }) => {
      test.setTimeout(90_000);
      await shiftClockToUtcHour(page, utcHour);
      const slot = `io-return-greeting-${savedBucket}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      // Played, not seeded: this session's own save must write the bucket.
      await playSteps(page, `/aftersign/?slot=${slot}&player=${slot}`, packetDelivered().steps);
      await tapChoice(page, "return-to-io");
      await expect(page.locator('[data-beat-id="io-return-recognition"]')).toBeVisible({ timeout: WAIT_MS });

      // First session: no stored bucket at boot, so Io offers no return greeting.
      expect(await page.evaluate(() => window.__game?.npcs.io.returnGreeting ?? null)).toBeNull();
      await expect(page.locator("#ioReturnGreetingLine")).toBeHidden();
      const packetAcknowledgment = (await page.locator("#line").textContent())?.trim() ?? "";
      expect(packetAcknowledgment).toContain("blue seal unbroken");

      // The authoritative save carries the first session's bucket.
      await expect
        .poll(async () => {
          const r = await page.request.get(`/aftersign/save/${slot}/${slot}`);
          if (!r.ok()) return null;
          return (await r.json())?.payload?.save?.lastSeenBucket ?? null;
        }, { timeout: WAIT_MS })
        .toBe(savedBucket);

      await shiftClockToUtcHour(page, reload.utcHour);
      await page.reload({ waitUntil: "load" });
      await returnToIoAfterDelivery(page);
      await expect(page.locator('[data-beat-id="io-return-recognition"]')).toBeVisible({ timeout: WAIT_MS });

      expect(await page.evaluate(() => new Date().getUTCHours())).toBe(reload.utcHour);
      const greeting = await page.evaluate(() => window.__game?.npcs.io.returnGreeting ?? null);
      expect(greeting).toMatchObject({ id: `${savedBucket}-return`, line: savedLine });
      await expect(page.locator("#ioReturnGreetingLine")).toBeVisible();
      await expect(page.locator("#ioReturnGreetingLine")).toHaveText(savedLine);
      await expect(page.locator("#ioReturnGreetingLine")).not.toHaveText(reload.line);
      await expect(page.locator("#ioReturnGreetingLine")).toHaveAttribute("data-greeting-id", `${savedBucket}-return`);
      await expect(page.locator("#line")).toHaveText(packetAcknowledgment);
    });
  }
});
