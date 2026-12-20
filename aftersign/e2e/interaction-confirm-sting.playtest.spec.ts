import { expect, test, type Page } from "@playwright/test";
import { playSteps, type RouteStep } from "./helpers/route";
import { packetChoice, packetDelivered } from "./helpers/routes";

const WAIT_MS = 10_000;

type ScheduledChirp = { initialHz: number; finalHz: number; stopAt: number };
type AudioWindow = {
  __scheduledConfirmChirps?: ScheduledChirp[];
  __game?: { _runtime?: { audio?: { lastCue?: string } } };
};

// Records every oscillator's scheduled frequency envelope so the spec can
// observe the audio result without driving the game through window.__game.
const probeOscillators = (page: Page) =>
  page.addInitScript(() => {
    const scheduled: Array<{ initialHz: number; finalHz: number; stopAt: number }> = [];
    (window as unknown as { __scheduledConfirmChirps: typeof scheduled }).__scheduledConfirmChirps = scheduled;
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
  });

const lastCue = (page: Page) =>
  page.evaluate(() => (window as unknown as AudioWindow).__game?._runtime?.audio?.lastCue);

const descendingChirps = (page: Page) =>
  page.evaluate(() =>
    ((window as unknown as AudioWindow).__scheduledConfirmChirps ?? []).filter(
      ({ initialHz, finalHz }) => initialHz === 880 && finalHz === 660,
    ).length,
  );

// The packetDelivered() route is packetChoice() plus these delivery taps; the
// spec plays packetChoice(), works the sound control, then plays the rest of
// the same route so there is one route through the delivery.
const deliverySteps = (): RouteStep[] =>
  packetDelivered().steps.slice(packetChoice().steps.length);

const url = (slot: string) => `/aftersign/?slot=${slot}&player=e2e-${slot.slice(-6)}`;

test.describe("AFTERSIGN interaction-confirm sting", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("a visible audio-enable tap followed by delivery schedules the canonical descending chirp", async ({ page }) => {
    const slot = `interaction-confirm-sting-${Date.now()}`;
    await probeOscillators(page);
    await playSteps(page, url(slot), packetChoice().steps);
    const soundButton = page.locator("#soundButton");
    await expect(soundButton).toBeVisible({ timeout: WAIT_MS });
    await soundButton.tap();
    await expect(soundButton).toHaveAccessibleName("Mute music", { timeout: WAIT_MS });
    expect(await descendingChirps(page)).toBe(0);
    await runDelivery(page);
    await expect.poll(() => lastCue(page)).toBe("interaction-confirm-chirp");
    expect(await descendingChirps(page)).toBe(1);
  });

  test("delivery without the player enabling sound schedules no confirmation chirp", async ({ page }) => {
    const slot = `interaction-confirm-silent-${Date.now()}`;
    await probeOscillators(page);
    await playSteps(page, url(slot), packetDelivered().steps);
    // The delivery tap unlocks the AudioContext for the kiosk tone, but the
    // player never tapped the sound control, so music (and the chirp) stay off.
    await expect(page.locator("#soundButton")).toHaveAccessibleName("Enable music", { timeout: WAIT_MS });
    await expect.poll(() => lastCue(page)).toBe("packet-confirmed");
    expect(await descendingChirps(page)).toBe(0);
  });

  test("a visible mute tap suppresses the confirmation chirp", async ({ page }) => {
    const slot = `interaction-confirm-muted-${Date.now()}`;
    await probeOscillators(page);
    await playSteps(page, url(slot), packetChoice().steps);
    const soundButton = page.locator("#soundButton");
    await expect(soundButton).toBeVisible({ timeout: WAIT_MS });
    await soundButton.tap();
    await expect(soundButton).toHaveAccessibleName("Mute music", { timeout: WAIT_MS });
    await soundButton.tap();
    await expect(soundButton).toHaveAccessibleName("Unmute music", { timeout: WAIT_MS });
    await runDelivery(page);
    await expect.poll(() => lastCue(page)).toBe("packet-confirmed");
    expect(await descendingChirps(page)).toBe(0);
  });
});

async function runDelivery(page: Page): Promise<void> {
  for (const step of deliverySteps()) {
    if ("tap" in step) {
      const target = page.locator(step.tap).first();
      await expect(target).toBeVisible({ timeout: WAIT_MS });
      await target.tap();
    } else if ("beat" in step) {
      await expect(page.locator(`[data-beat-id="${step.beat}"]`)).toBeVisible({ timeout: WAIT_MS });
    } else {
      await expect(page.locator(step.see).first()).toBeVisible({ timeout: WAIT_MS });
    }
  }
}
