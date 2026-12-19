import { expect, test, type Page } from "@playwright/test";
import { playRoute } from "./helpers/route";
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
    const url = `/aftersign/?slot=${slot}&player=${slot}`;
    await playRoute(page, url, bellArchiveOffer("blunt"));
    await tap(page, 'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])');
    await tap(page, 'button[data-maud-name-choice="remembered-name"]');

    const reset = page.locator(".slice-save-controls #resetButton");
    await expect(reset).toBeVisible({ timeout: WAIT });
    await reset.tap();
    await expect(reset).toHaveText("Confirm start fresh");
    const clearsBefore = saveLog.landedClears;
    await reset.tap();
    await waitForLandedClear(page, saveLog, clearsBefore);

    await playRoute(page, url, bellArchiveOffer("blunt"));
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
  test("fresh phone player can tap from Episode 1 through the first Act II door (#3558)", async ({ page }) => {
    test.setTimeout(180_000);
    const slot = `fresh-act-two-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}&player=e2e-${slot.slice(-6)}`, { waitUntil: "load" });

    // Every action below is a rendered player control: no seeded route or
    // harness input can skip the served Episode 1-to-Act II handoff.
    await tap(page, '#offeredJobs button[data-offered-job-id="job-safe-delivery"]');
    await tap(page, "#packetButton");
    await tapChoice(page, "acknowledge-kiosk");
    await tapChoice(page, "deliver-packet");
    await tapChoice(page, "return-to-io");
    await tap(page, 'button[data-return-reason="blunt"]:not([disabled])');
    await tapChoice(page, "ask-for-next-job");
    await tapChoice(page, "accept-second-packet");
    await tap(page, '#packetButton[data-packet-job="red-tag"]');
    await tapChoice(page, "acknowledge-kiosk");
    await tap(page, '[data-aftersign-tap-choice="take-the-long-way"]:not([disabled])');
    await tapChoice(page, "deliver-packet");
    await tapChoice(page, "return-to-io");
    await tap(page, 'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])');
    await tap(page, 'button[data-maud-name-choice="archive-decoy"]');
    await tapChoice(page, "open-unlit-door");
    await tapChoice(page, "keep-official-record");

    const beginEpisodeTwo = page.locator("#beginEpisodeTwo");
    await expect(beginEpisodeTwo).toBeVisible({ timeout: WAIT });
    await beginEpisodeTwo.tap();
    await tap(page, "#acceptEpisodeTwoJob:not([disabled])");
    await tap(page, 'button[data-niko-shortcut-choice="take"]');

    const actOneEnding = page.locator('[data-ending-id="episode-two-act-one"]');
    await expect(actOneEnding).toBeVisible({ timeout: WAIT });
    await expect(actOneEnding).toContainText("Episode 2 — Act I");
    await tap(page, '[data-episode-two-next-step="act-two-continuation"]');

    const actTwoOpening = page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]');
    await expect(actTwoOpening).toBeVisible({ timeout: WAIT });
    await expect(actTwoOpening).toContainText("Act II");
    await tap(page, '[data-act-two-opening-id="episode-two-act-two-take-opening"] button:has-text("I know where to begin")');
    await tap(page, '[data-act-two-opening-id="episode-two-act-two-take-opening"] button:has-text("Enter the first door")');

    const nextBeat = page.locator('[data-episode-two-next-beat="true"]');
    await expect(nextBeat).toBeVisible({ timeout: WAIT });
    await expect(nextBeat).toContainText("End of Episode 2, Act II");
  });

  test("red-tag Episode 2 does not keep Io's blue-seal return line on screen (#3328, #3380)", async ({ page }) => {
    test.setTimeout(150_000);
    const slot = `bell-redtag-episode-two-${Date.now()}`;
    // The live replay's path: red tag -> Carry the name -> Maud -> Unlit Door
    // -> Keep the official record, landing on Begin Episode 2.
    await playRoute(
      page,
      `/aftersign/?slot=${slot}&player=e2e-${slot.slice(-6)}`,
      redTagBeginEpisodeTwo("kind", "remembered-name", "keep-official-record"),
    );
    // The route lands on the Begin Episode 2 handoff. Its visible control is
    // the precondition; Io's Episode 1 return line may still sit at the door
    // here, because main.js tears it down only once the Night Post begins.
    await expect(page.locator("#beginEpisodeTwo")).toBeVisible({ timeout: WAIT });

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
    await playRoute(page, `/aftersign/?slot=${slot}&player=e2e-${slot.slice(-6)}`, redTagReturn("kind"));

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
