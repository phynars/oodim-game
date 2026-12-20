import { expect, test } from "@playwright/test";

const WAIT_MS = 10_000;

test.describe("AFTERSIGN interaction-confirm sting", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("a visible audio-enable tap followed by delivery schedules the canonical descending chirp", async ({ page }) => {
    const slot = `interaction-confirm-sting-${Date.now()}`;
    await page.addInitScript(() => {
      const scheduled: Array<{ initialHz: number; finalHz: number; stopAt: number }> = [];
      const Ctx = window.AudioContext;
      if (!Ctx) return;
      const createOscillator = Ctx.prototype.createOscillator;
      Ctx.prototype.createOscillator = function () {
        const oscillator = createOscillator.call(this);
        const entry = { initialHz: NaN, finalHz: NaN, stopAt: NaN };
        scheduled.push(entry);
        const setValue = oscillator.frequency.setValueAtTime.bind(oscillator.frequency);
        const rampValue = oscillator.frequency.linearRampToValueAtTime.bind(oscillator.frequency);
        const stop = oscillator.stop.bind(oscillator);
        oscillator.frequency.setValueAtTime = (value, time) => {
          entry.initialHz = value;
          return setValue(value, time);
        };
        oscillator.frequency.linearRampToValueAtTime = (value, time) => {
          entry.finalHz = value;
          return rampValue(value, time);
        };
        oscillator.stop = (time) => {
          entry.stopAt = time;
          return stop(time);
        };
        return oscillator;
      };
      (window as unknown as { __scheduledConfirmChirps: typeof scheduled }).__scheduledConfirmChirps = scheduled;
    });
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    const soundButton = page.locator("#soundButton");
    await expect(soundButton).toBeVisible({ timeout: WAIT_MS });
    await soundButton.tap();
    await expect(soundButton).toHaveAccessibleName("Mute music", { timeout: WAIT_MS });
    const offer = page.locator("#job-offer-job-safe-delivery");
    await expect(offer).toBeVisible({ timeout: WAIT_MS });
    await offer.tap();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __game?: { _runtime?: { audio?: { lastCue?: string } } } }).__game?._runtime?.audio?.lastCue)).toBe("job-offer-selected");
    await page.getByRole("button", { name: "Safe delivery · low risk" }).tap();
    await page.getByRole("button", { name: "Deliver packet" }).tap();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __game?: { _runtime?: { audio?: { lastCue?: string } } } }).__game?._runtime?.audio?.lastCue)).toBe("interaction-confirm-chirp");
    const chirps = await page.evaluate(() => (window as unknown as { __scheduledConfirmChirps: Array<{ initialHz: number; finalHz: number; stopAt: number }> }).__scheduledConfirmChirps);
    expect(chirps.some(({ initialHz, finalHz }) => initialHz === 880 && finalHz === 660)).toBe(true);
  });

  test("a visible mute tap suppresses the confirmation chirp", async ({ page }) => {
    const slot = `interaction-confirm-muted-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    const soundButton = page.locator("#soundButton");
    await expect(soundButton).toBeVisible({ timeout: WAIT_MS });
    await soundButton.tap();
    await expect(soundButton).toHaveAccessibleName("Mute music", { timeout: WAIT_MS });
    await soundButton.tap();
    await expect(soundButton).toHaveAccessibleName("Unmute music", { timeout: WAIT_MS });
    const offer = page.locator("#job-offer-job-safe-delivery");
    await expect(offer).toBeVisible({ timeout: WAIT_MS });
    await offer.tap();
    await page.getByRole("button", { name: "Safe delivery · low risk" }).tap();
    await page.getByRole("button", { name: "Deliver packet" }).tap();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __game?: { _runtime?: { audio?: { lastCue?: string } } } }).__game?._runtime?.audio?.lastCue)).toBe("packet-confirmed");
  });
});
