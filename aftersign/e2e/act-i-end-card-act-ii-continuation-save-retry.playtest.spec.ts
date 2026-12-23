import { expect, test } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { actOneEnd } from "./helpers/routes";
import { tapVisible, tap, trackPendingSaves, closeAfterSavesSettle, WAIT, TEST_TIMEOUT, CONTINUE_TO_ACT_TWO, PHONE } from "./helpers/actTwoContinuation";

test.describe("Act I end-card Act II continuation (#3054)", () => {
  test.use(PHONE);

  for (const answer of ["take", "refuse"] as const) {
    test(`keeps the ${answer} Child answer retryable when its authoritative save rejects`, async ({ page }) => {
      test.setTimeout(TEST_TIMEOUT);
      const pendingSaves = trackPendingSaves(page);
      const id = Date.now();
      const url = `/aftersign/?slot=act-two-retry-${answer}-${id}&player=e2e-${id}`;
      await playRoute(page, url, actOneEnd("blunt", "archive-decoy", "keep-official-record", answer), { inViewport: true });
      await tap(page, CONTINUE_TO_ACT_TWO);
      const opening = page.locator(`[data-act-two-opening-id="episode-two-act-two-${answer}-opening"]`);
      const selectedAnswer = answer === "take"
        ? opening.getByRole("button", { name: /I know where to begin/ })
        : opening.getByRole("button", { name: "I don't know." });
      const saveRoute = "**/aftersign/save/**";
      await page.route(saveRoute, async (route) => {
        if (route.request().method() === "PUT") await route.abort("failed");
        else await route.continue();
      });
      await tapVisible(page, selectedAnswer);
      await expect(selectedAnswer).toBeVisible({ timeout: WAIT });
      await expect(opening.locator('[data-act-two-continuation="content-complete"]')).toHaveCount(0);
      await page.unroute(saveRoute);

      await tapVisible(page, selectedAnswer);
      await expect(opening.locator('[data-act-two-continuation="content-complete"]')).toHaveText("Episode 2, Act II is complete.");
      // The fresh context proves restore from the server slot; the first page's
      // WebGL scene keeps rendering until closed and, on a 2-CPU box, slowed the
      // restored page's first frame from ~1 s to ~25 s (#3458). Close it once its
      // save PUTs have been answered, so the restore still reads the landed save.
      await closeAfterSavesSettle(page, pendingSaves);
      const restoredContext = await page.context().browser()!.newContext({
        viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
      });
      const restoredPage = await restoredContext.newPage();
      await restoredPage.goto(url, { waitUntil: "load" });
      await expect(restoredPage.locator('[data-unaddressed-child-response="true"]')).toBeVisible({ timeout: WAIT });
      await restoredContext.close();
    });
  }

  test("keeps Enter the first door retryable when its authoritative save rejects", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const id = Date.now();
    const url = `/aftersign/?slot=act-two-continue-retry-${id}&player=e2e-${id}`;
    await playRoute(page, url, actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"), { inViewport: true });
    await tap(page, CONTINUE_TO_ACT_TWO);
    const opening = page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]');
    await tapVisible(page, opening.getByRole("button", { name: /I know where to begin/ }));
    const continueButton = opening.getByRole("button", { name: "Enter the first door" });
    const saveRoute = "**/aftersign/save/**";
    await page.route(saveRoute, async (route) => {
      if (route.request().method() === "PUT") await route.abort("failed");
      else await route.continue();
    });
    await tapVisible(page, continueButton);
    await expect(continueButton).toBeVisible({ timeout: WAIT });
    await expect(page.locator('[data-episode-two-next-beat="true"]')).toHaveCount(0);
    await page.unroute(saveRoute);

    await tapVisible(page, continueButton);
    await expect(page.locator('[data-episode-two-next-beat="true"]')).toBeVisible({ timeout: WAIT });
  });

  test("keeps completed Act II choices visible when Replay Act II choices cannot save", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const id = Date.now();
    await playRoute(page, `/aftersign/?slot=act-two-replay-retry-${id}&player=e2e-${id}`, actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"), { inViewport: true });
    await tap(page, CONTINUE_TO_ACT_TWO);
    const opening = page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]');
    await tapVisible(page, opening.getByRole("button", { name: /I know where to begin/ }));
    const response = opening.locator('[data-unaddressed-child-response="true"]');
    await expect(response).toContainText("Then show me the first door.");
    const saveRoute = "**/aftersign/save/**";
    await page.route(saveRoute, async (route) => {
      if (route.request().method() === "PUT") await route.abort("failed");
      else await route.continue();
    });
    await tapVisible(page, opening.getByRole("button", { name: "Replay Act II choices" }));
    await expect(response).toContainText("Then show me the first door.");
    await expect(opening.getByRole("button", { name: "Enter the first door" })).toBeVisible();
  });
});
