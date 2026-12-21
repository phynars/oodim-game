import { expect, test, type Page } from "@playwright/test";
import { playRoute, playSteps } from "./helpers/route";
import { bellArchiveOffer, directRedTagReturn, redTagBeginEpisodeTwo, redTagReturn } from "./helpers/routes";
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

    // #3544: renderText (now in the presentation orchestrator) stamps the
    // Carry-the-name offer; the phone player must see it without scrolling.
    await expect(
      page.locator('button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])').first(),
    ).toBeInViewport({ timeout: WAIT });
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
    // Every action below is a rendered player control: playSteps taps the
    // shared Episode 1 route from a fresh slot (never seeds a fixture), so no
    // harness input can skip the served Episode 1-to-Act II handoff.
    await playSteps(
      page,
      `/aftersign/?slot=${slot}&player=e2e-${slot.slice(-6)}`,
      redTagBeginEpisodeTwo("blunt", "archive-decoy", "keep-official-record").steps,
    );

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

  test("red-tag return retires the delivery prompt before and after Carry the name (#3582)", async ({ page }) => {
    test.setTimeout(120_000);
    const slot = `bell-redtag-${Date.now()}`;
    // Replay the report's red-tag return: Keep the seal, I listened, Deliver
    // red tag, then Return to Io; it does not take the route-risk fork.
    await playRoute(page, `/aftersign/?slot=${slot}&player=e2e-${slot.slice(-6)}`, directRedTagReturn("kind"));

    const routeChoice = page.locator("#routeChoice");
    const sealLine = "The seal held. That buys you the longer route.";
    const assertRetiredDeliveryPrompt = async () => {
      await expect(routeChoice).toHaveAttribute("data-visible", "false");
      await expect(routeChoice).not.toBeInViewport();
      // The report saw this completed-delivery line duplicated; absence is
      // valid, but every rendered text node together must appear at most once.
      await expect.poll(async () => page.locator("body").getByText(sealLine, { exact: true }).count()).toBeLessThanOrEqual(1);
    };

    // The return-recognition screen is the first reported leak surface, before
    // the player taps the visible Carry-the-name control.
    await assertRetiredDeliveryPrompt();
    await tap(page, 'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])');
    const heading = page.getByText("Maud Underbell — Bell Archive", { exact: true });
    const name = page.locator('button[data-maud-name-choice="remembered-name"]');
    await expect(heading).toBeVisible({ timeout: WAIT });
    // The hand-off is the second reported surface. The new question must be
    // visible while the completed delivery prompt remains retired.
    await assertRetiredDeliveryPrompt();
    await expect(page.locator("#ioLedgerLine")).toBeEmpty();
    await expect(page.locator("#aftersignRedTagRecipientLine")).toHaveCount(0);
    await expect(heading).toBeInViewport({ ratio: 0.99, timeout: WAIT });
    await expect.poll(async () => (await heading.boundingBox())?.y ?? Infinity).toBeLessThan(PHONE.height / 2);
    await expect(name).toBeInViewport({ ratio: 1, timeout: WAIT });
  });
});
