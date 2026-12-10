import { expect, test, type Page } from "@playwright/test";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";
import { playRoute, playSteps } from "./helpers/route";
import { bellArchiveOffer, redTagBeginEpisodeTwo, redTagReturn } from "./helpers/routes";
import { recordSaveRequests, waitForLandedClear } from "./helpers/saveRequests";

// Served phone replay of the Bell Archive ending; it plays to the lit-lamp card with real taps.
const PHONE = { width: 390, height: 844 } as const;
const WAIT = 15_000;

async function beat(page: Page, id: string) {
  await expect(page.locator(`[data-beat-id="${id}"]`)).toBeVisible({ timeout: WAIT });
}

async function tap(page: Page, selector: string) {
  const control = page.locator(selector).first();
  await expect(control).toBeVisible({ timeout: WAIT });
  await control.tap();
}

async function tapChoice(page: Page, id: string) {
  await tap(page, `button[data-choice-id="${id}"]:not([disabled])`);
}

async function reachArchive(page: Page, returnReason: "blunt" | "kind" = "blunt") {
  await beat(page, "packet-offered");
  await tap(page, '#offeredJobs button[data-offered-job-id="job-safe-delivery"]');
  await tap(page, "#packetButton");
  await beat(page, "packet-choice");
  await tapChoice(page, "acknowledge-kiosk");
  await tapChoice(page, "deliver-packet");
  await returnToIoAfterDelivery(page);
  await beat(page, "io-return-recognition");
  await tap(page, `button[data-return-reason="${returnReason}"]:not([disabled])`);
  await beat(page, "return-tone-choice");
  await tapChoice(page, "ask-for-next-job");
  await beat(page, "io-next-job");
  await tapChoice(page, "accept-second-packet");
  await tapChoice(page, "deliver-packet");
  await beat(page, "packet-offered");
  await tap(page, '#offeredJobs button[data-offered-job-id="job-night-transfer"]');
  const deliver = page.getByRole("button", { name: "Deliver packet" });
  await expect(deliver).toBeInViewport({ ratio: 1 });
  await tap(page, "#packetButton");
  await beat(page, "packet-choice");
  await tapChoice(page, "acknowledge-kiosk");
  await tapChoice(page, "deliver-packet");
  await returnToIoAfterDelivery(page);
  await beat(page, "io-return-recognition");
}

test.describe("Bell Archive phone reachability (#3084)", () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

  test("tap-only reveals remain completely in the phone viewport", async ({ page }) => {
    test.setTimeout(120_000);
    const slot = `bell-phone-reach-${Date.now()}`;
    // Starts at the recorded "Carry the name" offer in the box; CI plays it.
    await playRoute(page, `/aftersign/?slot=${slot}&player=e2e-${slot.slice(-6)}`, bellArchiveOffer("blunt"));

    await tap(page, 'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])');
    const name = page.locator('button[data-maud-name-choice="remembered-name"]');
    const heading = page.getByText("Maud Underbell — Bell Archive", { exact: true });
    // 0.99: the panel's io-recognition matrix3d yaw costs a sub-pixel sliver.
    await expect(heading).toBeInViewport({ ratio: 0.99 });
    await expect.poll(async () => (await heading.boundingBox())?.y ?? Infinity).toBeLessThan(PHONE.height / 2);
    await expect(name).toBeInViewport({ ratio: 1 });
    await name.tap();

    const ending = page.locator('[data-ending-id="maud-bell-archive-lit"]');
    await expect(ending).toContainText("Archive district lamp stays lit.");
    await expect(ending).toContainText("Archive district lamp: lit");
    await expect(ending).not.toContainText("The district light stays lit.");
    await expect(page.getByRole("button", { name: "Go to the Unlit Door" })).toBeInViewport({ ratio: 1 });
  });

  test("keeps the Bell Archive open after a same-slot second run", async ({ page }) => {
    test.setTimeout(180_000);
    const slot = `bell-reset-${Date.now()}`;
    const saveLog = recordSaveRequests(page);
    await page.goto(`/aftersign/?slot=${slot}&player=${slot}`, { waitUntil: "load" });

    await reachArchive(page, "kind");
    await tap(page, 'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])');
    await tap(page, 'button[data-maud-name-choice="remembered-name"]');

    const reset = page.locator(".slice-save-controls #resetButton");
    await expect(reset).toBeVisible({ timeout: WAIT });
    await reset.tap();
    await expect(reset).toHaveText("Confirm start fresh");
    const clearsBefore = saveLog.landedClears;
    await reset.tap();
    await waitForLandedClear(page, saveLog, clearsBefore);

    await reachArchive(page, "blunt");
    await tap(page, 'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])');
    const heading = page.getByText("Maud Underbell — Bell Archive", { exact: true });
    // The Io-return `#orraPaybackAction` button stays mounted, disabled and
    // stamped committed (orra-payback.playtest.spec.ts requires that). The
    // regression is the Episode 1 card's handoff re-appearing beside Maud.
    const carry = page.locator(
      '#episodeOneEnding button[data-orra-payback-action="carry-name-to-bell-archive"]:not(#orraPaybackAction)',
    );
    await expect.poll(async () => heading.isVisible(), { timeout: 3_000 }).toBe(true);
    await expect.poll(async () => carry.count(), { timeout: 3_000 }).toBe(0);
    // Let any queued terminal-card renders flush (frame-quiesced, not
    // wall-clock): a stale handoff would be re-appended within these frames.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          let frames = 0;
          const step = () => (++frames >= 120 ? resolve() : requestAnimationFrame(step));
          requestAnimationFrame(step);
        }),
    );
    await expect(heading).toBeVisible();
    await expect(carry).toHaveCount(0);
  });
  test("red-tag Episode 2 does not keep Io's blue-seal return line on screen (#3328, #3380)", async ({ page }) => {
    test.setTimeout(150_000);
    const slot = `bell-redtag-episode-two-${Date.now()}`;
    // The live replay's path: red tag -> Carry the name -> Maud -> Unlit Door
    // -> Keep the official record, landing on Begin Episode 2.
    await playSteps(
      page,
      `/aftersign/?slot=${slot}&player=e2e-${slot.slice(-6)}`,
      redTagBeginEpisodeTwo("kind", "remembered-name", "keep-official-record").steps,
    );
    // Episode 1's return line is on screen at the door; it is what leaked.
    await expect(page.locator("#ioReturnLine")).toContainText("So did the blue seal");

    // Io's sealed-return line lived in the #ioReturnLine sibling of #line and
    // stayed visible above every Episode 2 screen on main.
    const noBlueSeal = async () => {
      await expect(page.locator("#ioReturnLine")).toHaveCount(0);
      await expect(page.locator("body")).not.toContainText("So did the blue seal");
    };

    await tap(page, "#beginEpisodeTwo");
    await expect(page.locator("#acceptEpisodeTwoJob:not([disabled])")).toBeVisible({ timeout: WAIT });
    await noBlueSeal();

    await tap(page, "#acceptEpisodeTwoJob:not([disabled])");
    await tap(page, 'button[data-niko-shortcut-choice="refuse"]');
    await expect(page.locator('[data-ending-id="episode-two-act-one"]')).toBeVisible({ timeout: WAIT });
    await noBlueSeal();

    await tap(page, '[data-episode-two-next-step="act-two-continuation"]');
    await tap(page, '[data-act-two-opening-id="episode-two-act-two-refuse-opening"] button:has-text("I don\'t know.")');
    await expect(page.locator('[data-act-two-continuation="content-complete"]')).toBeVisible({ timeout: WAIT });
    await noBlueSeal();
  });

  test("red-tag path: Carry the name brings the archive question into view (#3264, #3334)", async ({ page }) => {
    test.setTimeout(120_000);
    const slot = `bell-redtag-${Date.now()}`;
    // #3334 plays the reported acknowledgement and route-risk choice. The
    // route stops before Carry the name so this test drives the visible tap.
    await playSteps(page, `/aftersign/?slot=${slot}&player=e2e-${slot.slice(-6)}`, redTagReturn("kind").steps);

    await tap(page, 'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])');
    const heading = page.getByText("Maud Underbell — Bell Archive", { exact: true });
    const name = page.locator('button[data-maud-name-choice="remembered-name"]');
    // Carrying the name retires the prior Io return controls, rather than
    // leaving their row above Maud and pushing the new question below fold.
    await expect(page.locator("#routeChoice")).toHaveAttribute("data-visible", "false");
    await expect(page.locator("#ioLedgerLine")).toBeEmpty();
    await expect(page.locator("#aftersignRedTagRecipientLine")).toHaveCount(0);
    // No manual swipe: the archive question must arrive on screen by itself.
    await expect(heading).toBeInViewport({ ratio: 0.99, timeout: WAIT });
    // #3264 triage: the heading lands in the top half of the phone (y < 422).
    await expect.poll(async () => (await heading.boundingBox())?.y ?? Infinity).toBeLessThan(PHONE.height / 2);
    await expect(name).toBeInViewport({ ratio: 1, timeout: WAIT });
  });
});
