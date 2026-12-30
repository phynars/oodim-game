import { expect, test, type Locator, type Page } from "@playwright/test";

const PHONE_VIEWPORT = { width: 390, height: 844 } as const;
// Boot can be slow on CI (WebGL + bundle); later steps are fast state flips.
const BOOT_WAIT_MS = 60_000;
const STEP_WAIT_MS = 10_000;

type AudioState = {
  unlocked?: boolean;
  interactionMuted?: boolean;
  ambientStarted?: boolean;
  ambientState?: string;
  musicStarted?: boolean;
  musicMuted?: boolean;
  lastCue?: string | null;
};

type GameState = {
  _runtime?: { audio?: AudioState };
  player?: { musicMuted?: boolean };
  save?: { lastPersistedAt?: string | null; authority?: string };
};

declare global {
  interface Window {
    __game?: GameState;
  }
}

// Interaction voices (playTone, the recognition chirp) set their pitch with
// frequency.setValueAtTime; the music layer and kiosk hum assign
// frequency.value. Counting oscillators whose pitch is scheduled that way
// observes whether a foreground voice was actually created, independent of
// any state flag the controller publishes.
const installInteractionVoiceProbe = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { __interactionVoices: number };
  w.__interactionVoices = 0;
  const Ctx = window.AudioContext;
  if (!Ctx) return;
  const create = Ctx.prototype.createOscillator;
  Ctx.prototype.createOscillator = function (this: AudioContext) {
    const osc = create.call(this);
    const setAt = osc.frequency.setValueAtTime.bind(osc.frequency);
    osc.frequency.setValueAtTime = (value: number, time: number) => {
      w.__interactionVoices += 1;
      return setAt(value, time);
    };
    return osc;
  };
});
const interactionVoices = (page: Page) =>
  page.evaluate(() => (window as unknown as { __interactionVoices?: number }).__interactionVoices ?? 0);

const audio = (page: Page) => page.evaluate(() => ({ ...(window.__game?._runtime?.audio ?? {}) }));

// Every tap carries its own timeout so a stalled actionability wait fails
// with a locator error naming the step instead of the opaque 90s test timeout.
const tapVisible = async (locator: Locator) => {
  await expect(locator).toBeVisible({ timeout: STEP_WAIT_MS });
  await expect(locator).toBeEnabled({ timeout: STEP_WAIT_MS });
  await locator.scrollIntoViewIfNeeded({ timeout: STEP_WAIT_MS });
  await locator.tap({ timeout: STEP_WAIT_MS });
};

test.describe("AFTERSIGN served audio", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  test("audio denial leaves the rendered sound control usable", async ({ page }) => {
    await page.addInitScript(() => {
      class RejectedAudioContext {
        state = "suspended";
        resume() { return Promise.reject(new Error("autoplay denied")); }
      }
      Object.defineProperty(window, "AudioContext", { configurable: true, value: RejectedAudioContext });
    });
    await page.goto(`/aftersign/index.html?slot=audio-denied-${Date.now()}`, { waitUntil: "load" });
    const soundButton = page.getByRole("button", { name: "Enable music" });
    await tapVisible(soundButton);
    await expect.poll(async () => (await audio(page)).lastCue, { timeout: STEP_WAIT_MS }).toBe("unavailable");
    await expect(soundButton).toBeVisible();
    await expect(soundButton).toBeEnabled();
  });

  test("a muted music choice survives Start fresh and a later delivery gesture", async ({ page }) => {
    test.setTimeout(150_000);

    await page.goto(`/aftersign/index.html?slot=audio-reset-${Date.now()}`, { waitUntil: "load" });
    const offered = page.locator("button[data-offered-job-id]").first();
    await expect(offered).toBeVisible({ timeout: BOOT_WAIT_MS });
    await tapVisible(offered);
    const soundButton = page.getByRole("button", { name: "Enable music" });
    await expect(soundButton).toBeVisible();
    await tapVisible(soundButton);
    await expect(page.getByRole("button", { name: "Mute music" })).toBeVisible();
    await tapVisible(page.getByRole("button", { name: "Mute music" }));
    await expect.poll(async () => (await audio(page)).musicMuted, { timeout: STEP_WAIT_MS }).toBe(true);

    const reset = page.locator(".slice-save-controls #resetButton");
    await tapVisible(reset);
    await expect(reset).toHaveText("Confirm start fresh");
    await expect(page.locator("#resetWarning")).toHaveText("This erases your progress and resets your sound setting");
    await tapVisible(reset);
    await expect(reset).toHaveText("Start fresh");
    await expect(page.locator("#soundButton")).toHaveText("Enable music");
    // The extracted presentation slice (#3272) owns the HUD clearance: the
    // served HUD publishes a positive height for the stage to clear.
    await expect.poll(
      () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--aftersign-hud-height")) || 0),
      { timeout: STEP_WAIT_MS },
    ).toBeGreaterThan(0);

    const savedBeforeDelivery = await page.evaluate(() => window.__game?.save?.lastPersistedAt ?? null);
    await tapVisible(page.locator("#packetButton"));
    await tapVisible(page.locator("#deliverButton"));
    await expect.poll(async () => (await audio(page)).musicStarted, { timeout: STEP_WAIT_MS }).toBe(false);
    await expect.poll(async () => (await audio(page)).musicMuted, { timeout: STEP_WAIT_MS }).toBe(false);
    await expect(page.locator("#soundButton")).toHaveText("Enable music");

    // The delivery wrote a fresh save; it must still carry the mute so a
    // reload after Start fresh does not turn music back on (#3344).
    await expect.poll(
      () => page.evaluate(() => window.__game?.player?.musicMuted),
      { timeout: STEP_WAIT_MS },
    ).toBe(true);
    // Delivery persists with `dirty: true`, so wait for a save stamp newer
    // than the pre-delivery one rather than for a clean flag.
    await page.waitForFunction(
      (before) => {
        const stamp = window.__game?.save?.lastPersistedAt;
        return Boolean(stamp) && stamp !== before;
      },
      savedBeforeDelivery,
      { timeout: STEP_WAIT_MS },
    );
    await page.reload({ waitUntil: "load" });
    await expect.poll(
      () => page.evaluate(() => window.__game?.player?.musicMuted),
      { timeout: BOOT_WAIT_MS },
    ).toBe(true);
    const resetAfterReload = page.locator(".slice-save-controls #resetButton");
    await tapVisible(resetAfterReload);
    await tapVisible(resetAfterReload);
    await expect(resetAfterReload).toHaveText("Start fresh");
    await expect.poll(async () => (await audio(page)).interactionMuted, { timeout: STEP_WAIT_MS }).toBe(true);
    await tapVisible(page.locator("#packetButton"));
    await tapVisible(page.locator("#deliverButton"));
    await expect.poll(async () => (await audio(page)).musicStarted, { timeout: STEP_WAIT_MS }).toBe(false);
    await expect.poll(async () => (await audio(page)).musicMuted, { timeout: STEP_WAIT_MS }).toBe(true);
    await expect(page.locator("#soundButton")).toHaveText("Enable music");
  });

  test("mute preference survives reloads for its slot and remains isolated", async ({ browser }) => {
    test.setTimeout(150_000);
    const slot = `audio-persistence-${Date.now()}`;
    const firstContext = await browser.newContext({ ...PHONE_VIEWPORT, hasTouch: true, isMobile: true });
    const firstPage = await firstContext.newPage();
    await firstPage.goto(`/aftersign/index.html?slot=${slot}`, { waitUntil: "load" });
    await tapVisible(firstPage.locator("button[data-offered-job-id]").first());
    await tapVisible(firstPage.getByRole("button", { name: "Enable music" }));
    const savedBeforeMute = await firstPage.evaluate(() => window.__game?.save?.lastPersistedAt ?? null);
    await tapVisible(firstPage.getByRole("button", { name: "Mute music" }));
    await expect.poll(async () => (await audio(firstPage)).musicMuted, { timeout: STEP_WAIT_MS }).toBe(true);
    await expect.poll(
      () => firstPage.evaluate(() => window.__game?.player?.musicMuted),
      { timeout: STEP_WAIT_MS },
    ).toBe(true);
    // Reload only once the mute choice itself has been persisted: a save
    // stamp newer than the pre-tap one, with nothing left dirty.
    await firstPage.waitForFunction(
      (before) => {
        const save = window.__game?.save;
        return Boolean(save?.lastPersistedAt)
          && save.lastPersistedAt !== before
          && save.dirty === false;
      },
      savedBeforeMute,
      { timeout: STEP_WAIT_MS },
    );
    await firstPage.reload({ waitUntil: "load" });
    await tapVisible(firstPage.locator("button[data-offered-job-id]").first());
    await expect.poll(async () => (await audio(firstPage)).musicMuted, { timeout: STEP_WAIT_MS }).toBe(true);
    // The persisted mute reaches the runtime flag without a fresh toggle.
    await expect.poll(async () => (await audio(firstPage)).interactionMuted, { timeout: STEP_WAIT_MS }).toBe(true);
    await expect(firstPage.locator("#soundButton")).toHaveText("Enable music");
    await expect(firstPage.locator("#soundButton")).toHaveAttribute("aria-label", "Enable music");
    await tapVisible(firstPage.getByRole("button", { name: "Enable music" }));
    await expect.poll(async () => (await audio(firstPage)).musicMuted, { timeout: STEP_WAIT_MS }).toBe(false);
    await firstPage.reload({ waitUntil: "load" });
    await tapVisible(firstPage.locator("button[data-offered-job-id]").first());
    await expect.poll(async () => (await audio(firstPage)).musicMuted, { timeout: STEP_WAIT_MS }).toBe(false);
    await firstContext.close();

    const otherContext = await browser.newContext({ ...PHONE_VIEWPORT, hasTouch: true, isMobile: true });
    const otherPage = await otherContext.newPage();
    await otherPage.goto(`/aftersign/index.html?slot=${slot}-other`, { waitUntil: "load" });
    await tapVisible(otherPage.locator("button[data-offered-job-id]").first());
    await expect.poll(async () => (await audio(otherPage)).musicMuted, { timeout: STEP_WAIT_MS }).toBe(false);
    await expect(otherPage.locator("#soundButton")).toHaveText("Enable music");
    await expect(otherPage.locator("#soundButton")).toHaveAttribute("aria-label", "Enable music");
    await otherContext.close();
  });

  test("job and delivery gestures leave music disabled until the visible music control is tapped", async ({ page }) => {
    test.setTimeout(150_000);

    await page.goto(`/aftersign/index.html?slot=audio-explicit-${Date.now()}`, { waitUntil: "load" });
    const offered = page.locator("button[data-offered-job-id]").first();
    await expect(offered).toBeVisible({ timeout: BOOT_WAIT_MS });
    await tapVisible(offered);
    await expect.poll(async () => (await audio(page)).ambientStarted, { timeout: STEP_WAIT_MS }).toBe(true);
    await expect.poll(async () => (await audio(page)).musicStarted, { timeout: STEP_WAIT_MS }).toBe(false);
    await expect(page.getByRole("button", { name: "Enable music" })).toBeVisible();

    await tapVisible(page.locator("#packetButton"));
    await tapVisible(page.locator("#deliverButton"));
    await expect.poll(async () => (await audio(page)).musicStarted, { timeout: STEP_WAIT_MS }).toBe(false);
    await expect(page.getByRole("button", { name: "Enable music" })).toBeVisible();

    await tapVisible(page.getByRole("button", { name: "Enable music" }));
    await expect.poll(async () => (await audio(page)).musicStarted, { timeout: STEP_WAIT_MS }).toBe(true);
    await expect(page.getByRole("button", { name: "Mute music" })).toBeVisible();
  });

  test("visible job and music controls unlock, mute, and unmute synthesized music", async ({ page }) => {
    test.setTimeout(150_000);
    await installInteractionVoiceProbe(page);

    await test.step("boot to a visible job offer", async () => {
      await page.goto(`/aftersign/index.html?slot=audio-runtime-${Date.now()}`, { waitUntil: "load" });
      await expect(page.locator("button[data-offered-job-id]").first()).toBeVisible({ timeout: BOOT_WAIT_MS });
      // The fixed sound control offers to enable music; the legacy music
      // button stays hidden.
      await expect(page.locator("#soundButton")).toHaveText("Enable music");
      await expect(page.locator("#musicButton")).toBeHidden();
    });

    await test.step("job-offer tap unlocks ambient + music", async () => {
      // Job-offer tap unlocks ambient sound but cannot start music without consent.
      await tapVisible(page.locator("button[data-offered-job-id]").first());
      await expect.poll(async () => (await audio(page)).ambientStarted, { timeout: STEP_WAIT_MS }).toBe(true);
      await expect.poll(async () => (await audio(page)).musicStarted, { timeout: STEP_WAIT_MS }).toBe(false);
      await expect(page.locator("#soundButton")).toHaveText("Enable music", { timeout: STEP_WAIT_MS });
      await tapVisible(page.getByRole("button", { name: "Enable music" }));
      await expect(page.getByRole("button", { name: "Mute music" })).toBeVisible({ timeout: STEP_WAIT_MS });
      await expect(page.locator("#musicButton")).toBeHidden();
      // Positive control: the unmuted job-offer tap schedules its confirm voice,
      // so the probe below is live, not vacuously zero.
      await expect.poll(() => interactionVoices(page), { timeout: STEP_WAIT_MS }).toBeGreaterThan(0);
    });

    await test.step("tap Mute music", async () => {
      await tapVisible(page.locator("#soundButton").and(page.getByRole("button", { name: "Mute music" })));
      await expect.poll(async () => (await audio(page)).musicMuted, { timeout: STEP_WAIT_MS }).toBe(true);
      await expect.poll(async () => (await audio(page)).interactionMuted, { timeout: STEP_WAIT_MS }).toBe(true);
      await expect.poll(async () => (await audio(page)).lastCue, { timeout: STEP_WAIT_MS }).toBe("music-muted");
      // The visible packet and delivery controls request the packet cue. While
      // muted the cue is still stamped, but no interaction oscillator is made.
      const voicesBeforeDelivery = await interactionVoices(page);
      await tapVisible(page.locator("#packetButton"));
      await tapVisible(page.locator("#deliverButton"));
      await expect.poll(async () => (await audio(page)).lastCue, { timeout: STEP_WAIT_MS }).toBe("packet-confirmed");
      expect((await audio(page)).unlocked).toBe(true);
      expect(await interactionVoices(page)).toBe(voicesBeforeDelivery);
    });

    await test.step("tap Unmute music", async () => {
      await tapVisible(page.locator("#soundButton").and(page.getByRole("button", { name: "Unmute music" })));
      await expect.poll(async () => (await audio(page)).musicMuted, { timeout: STEP_WAIT_MS }).toBe(false);
      await expect.poll(async () => (await audio(page)).interactionMuted, { timeout: STEP_WAIT_MS }).toBe(false);
      await expect.poll(async () => (await audio(page)).lastCue, { timeout: STEP_WAIT_MS }).toBe("music-unmuted");
      await expect(page.locator("#soundButton")).toHaveText("Mute music");
      await expect(page.getByRole("button", { name: "Mute music" })).toBeVisible();
    });
  });
});
