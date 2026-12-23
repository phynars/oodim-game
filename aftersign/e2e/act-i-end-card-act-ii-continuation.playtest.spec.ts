import { expect, test, type Page } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { actOneEnd } from "./helpers/routes";
import { recordSaveRequests, waitForLandedClear } from "./helpers/saveRequests";

const WAIT = 15_000;
// Each test plays ~20 s on the head. Keep the cap tight: the fail-to-pass gate
// runs these against main (where the Act II control does not exist) with
// --retries=1, and a 240 s cap per attempt overran that job's 25-minute limit.
const TEST_TIMEOUT = 90_000;
// Plays to the Act II completion line ("content-complete") with real taps at
// 390x844, so served-reach records that line as rendered.
const CONTINUE_TO_ACT_TWO = '[data-episode-two-next-step="act-two-continuation"]';

test.describe("Act I end-card Act II continuation (#3054)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("shows and taps Continue to Act II from the Act I ending card at 390x844", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const id = Date.now();
    await playRoute(page, `/aftersign/?slot=act-two-control-${id}&player=e2e-${id}`, actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"), { inViewport: true });
    const continueButton = page.getByRole("button", { name: "Continue to Act II" });
    await tapVisible(page, continueButton);

    await expect(page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]')).toBeVisible({ timeout: WAIT });
  });

  for (const answer of ["take", "refuse"] as const) {
    test(`opens the ${answer} Act II card from the visible continuation control`, async ({ page }) => {
      test.setTimeout(TEST_TIMEOUT);
      const pendingSaves = trackPendingSaves(page);
      const id = Date.now();
      await playRoute(page, `/aftersign/?slot=act-two-${answer}-${id}&player=e2e-${id}`, actOneEnd("blunt", "archive-decoy", "keep-official-record", answer), { inViewport: true });
      await tap(page, CONTINUE_TO_ACT_TWO);
      const opening = page.locator(`[data-act-two-opening-id="episode-two-act-two-${answer}-opening"]`);
      await expect(opening).toBeVisible({ timeout: WAIT });
      await expect(opening).toContainText("Act II");
      await expectVisibleInViewport(page, opening);
      const uncertainAnswer = opening.getByRole("button", { name: "I don't know." });
      const confidentAnswer = opening.getByRole("button", { name: /I know where to begin/ });
      await expect(uncertainAnswer).toBeVisible({ timeout: WAIT });
      await expect(confidentAnswer).toBeVisible({ timeout: WAIT });
      const selectedAnswer = answer === "take" ? confidentAnswer : uncertainAnswer;
      const selectedAnswerCopy = answer === "take"
        ? "I know where to begin."
        : "I don't know.";
      await tapVisible(page, selectedAnswer);
      const childResponse = opening.locator('[data-unaddressed-child-response="true"]');
      await expect(childResponse).toContainText(
        answer === "take"
          ? "Then show me the first door."
          : "Then we begin by listening together.",
      );
      const completion = opening.locator('[data-act-two-continuation="content-complete"]');
      await expect(completion).toHaveText("Episode 2, Act II is complete.");
      const continued = opening.locator('[data-act-two-continuation="to-be-continued"]');
      await expect(continued).toHaveText("No further Episode 2 story is available yet. Enter the first door to view the current end.");
      await expectVisibleInViewport(page, continued);
      const endCard = opening.locator('[data-act-two-end-card="true"]');
      await expect(endCard).toContainText(`Shortcut answer: ${answer}`);
      await expect(endCard).toContainText("Where do you begin?");
      await expect(endCard).toContainText(selectedAnswerCopy);
      await expectVisibleInViewport(page, childResponse);
      await expectVisibleInViewport(page, endCard);
      const continueBeyondActTwo = opening.getByRole("button", { name: "Enter the first door" });
      await expect(continueBeyondActTwo).toBeVisible({ timeout: WAIT });
      await expect(opening.getByRole("button", { name: "Replay Act II choices" })).toBeVisible({ timeout: WAIT });
      await tapVisible(page, continueBeyondActTwo);
      const nextBeat = page.locator('[data-episode-two-next-beat="true"]');
      await expect(nextBeat).toContainText("End of Episode 2, Act II");
      await expect(nextBeat).toContainText("end of the currently available Episode 2 story");
      await expect(nextBeat.locator('[data-episode-two-continuation-outcome="entered-first-door"]'))
        .toHaveText("You enter the first door. More Episode 2 story is to be continued.");
      // A new browser context has no in-memory game state, so this distinguishes
      // slot restoration from reusing the original page's in-memory state.
      // The fresh context proves restore from the server slot; the first page's
      // WebGL scene keeps rendering until closed and, on a 2-CPU box, slowed the
      // restored page's first frame from ~1 s to ~25 s (#3458). Close it once its
      // save PUTs have been answered, so the restore still reads the landed save.
      await closeAfterSavesSettle(page, pendingSaves);
      const restoredContext = await page.context().browser()!.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      });
      const restoredPage = await restoredContext.newPage();
      await restoredPage.goto(`/aftersign/?slot=act-two-${answer}-${id}&player=e2e-${id}`, { waitUntil: "load" });
      const restoredNextBeat = restoredPage.locator('[data-episode-two-next-beat="true"]');
      await expect(restoredNextBeat).toContainText("End of Episode 2, Act II", { timeout: WAIT });
      await expect(restoredNextBeat).toContainText("end of the currently available Episode 2 story");
      await expect(restoredNextBeat.locator('[data-episode-two-continuation-outcome="entered-first-door"]'))
        .toHaveText("You enter the first door. More Episode 2 story is to be continued.");
      // #3587 — the door end must offer a forward, non-rewinding step, not
      // only replay / Start fresh.
      const stepThrough = restoredNextBeat.getByRole("button", { name: "Step through the first door" });
      await expectVisibleInViewport(restoredPage, stepThrough);
      await stepThrough.tap({ timeout: WAIT });
      const beyondDoor = restoredNextBeat.locator('[data-episode-two-beyond-door="true"]');
      await expect(beyondDoor).toContainText("This one is yours to carry next.", { timeout: WAIT });
      await expectVisibleInViewport(restoredPage, beyondDoor);
      await expect(stepThrough).toHaveCount(0);
      // #3587 F1 — beyond the door the player gets a new choice, not only
      // rewind / wipe, and both the step and the choice survive a reload.
      const readName = restoredNextBeat.getByRole("button", { name: "Read the name on the letter" });
      const pocketUnread = restoredNextBeat.getByRole("button", { name: "Pocket it unread" });
      await expectVisibleInViewport(restoredPage, pocketUnread);
      await expectVisibleInViewport(restoredPage, readName);
      await expect.poll(() => restoredPage.evaluate(
        () => (window as unknown as { __game?: { story?: { episodeTwoFirstDoorStep?: unknown } } }).__game?.story?.episodeTwoFirstDoorStep,
      ), { timeout: WAIT }).toBe("through");
      await restoredPage.reload({ waitUntil: "load" });
      const reloadedNextBeat = restoredPage.locator('[data-episode-two-next-beat="true"]');
      await expect(reloadedNextBeat.locator('[data-episode-two-beyond-door="true"]'))
        .toContainText("This one is yours to carry next.", { timeout: WAIT });
      await expect(reloadedNextBeat.getByRole("button", { name: "Step through the first door" })).toHaveCount(0);
      const letterChoice = answer === "take"
        ? reloadedNextBeat.getByRole("button", { name: "Read the name on the letter" })
        : reloadedNextBeat.getByRole("button", { name: "Pocket it unread" });
      await expectVisibleInViewport(restoredPage, letterChoice);
      await letterChoice.tap({ timeout: WAIT });
      const letterStep = answer === "take" ? "read-name" : "pocket-unread";
      await expect(reloadedNextBeat.locator(`[data-first-door-letter-response="${letterStep}"]`))
        .toContainText(answer === "take" ? "Now you know who is waiting." : "Some names should arrive before they are read.", { timeout: WAIT });
      await expect(reloadedNextBeat.locator('[data-episode-two-progress-kept="true"]'))
        .toContainText("You have reached the current end of Episode 2");
      await expect(reloadedNextBeat.locator('[data-episode-two-ending-title="true"]'))
        .toHaveText("End of available Episode 2");
      await expect(reloadedNextBeat.locator("[data-first-door-letter]")).toHaveCount(0);
      const replayQuestion = reloadedNextBeat.getByRole("button", { name: "Replay the Child's question (rewinds)" });
      await expectVisibleInViewport(restoredPage, replayQuestion);
      await replayQuestion.tap({ timeout: WAIT });
      const restoredOpening = restoredPage.locator(`[data-act-two-opening-id="episode-two-act-two-${answer}-opening"]`);
      await expect(restoredOpening).toContainText("Unaddressed Child: Where do you begin?", { timeout: WAIT });
      await restoredContext.close();
    });
  }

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

  test("replays Act II once after an overlay tap and closing Release notes at 390x844 (#3586)", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const id = Date.now();
    const url = `/aftersign/?slot=act-two-replay-release-notes-${id}&player=e2e-${id}`;
    await playRoute(page, url, actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"), { inViewport: true });
    await tap(page, CONTINUE_TO_ACT_TWO);
    const opening = page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]');
    await tapVisible(page, opening.getByRole("button", { name: /I know where to begin/ }));
    await tapVisible(page, opening.getByRole("button", { name: "Enter the first door" }));

    const replay = page.locator('[data-episode-two-next-beat="true"]').getByRole("button", { name: "Replay the Child's question (rewinds)" });
    await replay.scrollIntoViewIfNeeded();
    const replayBox = await replay.boundingBox();
    expect(replayBox, "Replay the Child's question needs an on-screen tap target").not.toBeNull();
    const replayTap = { x: replayBox!.x + replayBox!.width / 2, y: replayBox!.y + replayBox!.height / 2 };

    const trigger = page.getByRole("button", { name: "Release notes", exact: true });
    await tapVisible(page, trigger);
    const dialog = page.getByRole("dialog", { name: "Release notes" });
    await expect(dialog).toBeVisible({ timeout: WAIT });
    await page.mouse.move(195, 700);
    await page.mouse.down();
    await page.mouse.move(195, 300, { steps: 8 });
    await page.mouse.up();
    await page.touchscreen.tap(replayTap.x, replayTap.y);
    await expect(dialog).toBeVisible();
    await expect(page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]')).toHaveCount(0);

    await tapVisible(page, dialog.getByRole("button", { name: "Close release notes" }));
    await expect(dialog).toBeHidden({ timeout: WAIT });
    // #3586 review F2: the reported first post-close Replay tap re-opening
    // Release notes would need that tap to land on the fixed trigger. Measure
    // Replay again after close (scroll / layout shift) and check what sits at
    // its centre, then tap there once.
    const replayAfterClose = await replay.boundingBox();
    expect(replayAfterClose, "Replay the Child's question needs an on-screen tap target after close").not.toBeNull();
    const afterCloseTap = {
      x: replayAfterClose!.x + replayAfterClose!.width / 2,
      y: replayAfterClose!.y + replayAfterClose!.height / 2,
    };
    expect(await page.evaluate(({ x, y }) => {
      const hit = document.elementFromPoint(x, y);
      return hit?.closest('[data-act-two-continuation="replay-act-two"]') ? "replay" : hit?.id || hit?.tagName || null;
    }, afterCloseTap), "the post-close Replay tap point must hit Replay, not the Release notes trigger").toBe("replay");
    await page.touchscreen.tap(afterCloseTap.x, afterCloseTap.y);
    await expect(page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]'))
      .toContainText("Unaddressed Child: Where do you begin?", { timeout: WAIT });
    await expect(dialog).toBeHidden();
  });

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

  test("Start fresh after Enter the first door asks the Unaddressed Child again (PR #3412 F1)", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    const id = Date.now();
    const saves = recordSaveRequests(page);
    const url = `/aftersign/?slot=act-two-fresh-${id}&player=e2e-${id}`;
    await playRoute(page, url, actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"), { inViewport: true });
    await tap(page, CONTINUE_TO_ACT_TWO);
    const opening = page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]');
    await tapVisible(page, opening.getByRole("button", { name: /I know where to begin/ }));
    await tapVisible(page, opening.getByRole("button", { name: "Enter the first door" }));
    await expect(page.locator('[data-episode-two-next-beat="true"]')).toContainText("End of Episode 2, Act II", { timeout: WAIT });

    const clearsBefore = saves.landedClears;
    await tap(page, "#resetButton");
    await expect(page.locator("#resetButton")).toHaveText("Confirm start fresh");
    await tap(page, "#resetButton");
    await waitForLandedClear(page, saves, clearsBefore);
    await expect(page.locator('[data-episode-two-next-beat="true"]')).toHaveCount(0, { timeout: WAIT });
    const flag = await page.evaluate(
      () => (window as unknown as { __game?: { story?: { episodeTwoActTwoContinued?: unknown } } })
        .__game?.story?.episodeTwoActTwoContinued,
    );
    expect(flag === true, "Start fresh must clear episodeTwoActTwoContinued").toBe(false);

    // Replay to the Act II opening on the same slot with real taps.
    await page.goto(url, { waitUntil: "load" });
    await playRoute(page, url, actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"), { inViewport: true });
    await tap(page, CONTINUE_TO_ACT_TWO);
    await expect(opening).toBeVisible({ timeout: WAIT });
    await expect(page.locator('[data-episode-two-next-beat="true"]')).toHaveCount(0);
    await expect(opening).toContainText("Unaddressed Child: Where do you begin?");
    await expectVisibleInViewport(page, opening.getByRole("button", { name: /I know where to begin/ }));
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

  for (const answer of ["take", "refuse"] as const) {
    test(`restores each selected Act II opening after reload (${answer})`, async ({ page }) => {
      test.setTimeout(TEST_TIMEOUT);
      const id = Date.now();
      await playRoute(page, `/aftersign/?slot=act-two-reload-${answer}-${id}&player=e2e-${id}`, actOneEnd("blunt", "archive-decoy", "keep-official-record", answer), { inViewport: true });
      await tap(page, CONTINUE_TO_ACT_TWO);
      await expect(page.locator(`[data-act-two-opening-id="episode-two-act-two-${answer}-opening"]`)).toBeVisible({ timeout: WAIT });
      await page.reload({ waitUntil: "load" });
      await expect(page.locator(`[data-act-two-opening-id="episode-two-act-two-${answer}-opening"]`)).toBeVisible({ timeout: WAIT });
    });
  }
});

async function expectVisibleInViewport(page: Page, locator: ReturnType<Page["locator"]>): Promise<void> {
  await expect(locator).toBeVisible({ timeout: WAIT });
  await expect(locator).toBeInViewport({ ratio: 1 });
}

async function tapVisible(page: Page, control: ReturnType<Page["locator"]>): Promise<void> {
  await expectVisibleInViewport(page, control);
  await control.tap({ timeout: WAIT });
}

async function tap(page: Page, selector: string): Promise<void> {
  await tapVisible(page, page.locator(selector));
}

const SAVE_PUT = /\/aftersign\/save\//;

function trackPendingSaves(page: Page): () => number {
  let pending = 0;
  const isSavePut = (r: { method(): string; url(): string }) => r.method() === "PUT" && SAVE_PUT.test(r.url());
  page.on("request", (r) => { if (isSavePut(r)) pending += 1; });
  page.on("requestfinished", (r) => { if (isSavePut(r)) pending -= 1; });
  page.on("requestfailed", (r) => { if (isSavePut(r)) pending -= 1; });
  return () => pending;
}

async function closeAfterSavesSettle(page: Page, pendingSaves: () => number): Promise<void> {
  await expect.poll(pendingSaves, { timeout: WAIT, message: "the first page's save PUTs should be answered before it closes" }).toBe(0);
  await page.close();
}
