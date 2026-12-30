import { expect, test } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { actOneEnd, bellArchiveOffer } from "./helpers/routes";
import { expectVisibleInViewport, tapVisible, tap, trackPendingSaves, closeAfterSavesSettle, WAIT, TEST_TIMEOUT, CONTINUE_TO_ACT_TWO, PHONE } from "./helpers/actTwoContinuation";

test.describe("Act I end-card Act II continuation (#3054)", () => {
  test.use(PHONE);

  test("acknowledges Continue to Act II before showing Act II at 390x844", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const id = Date.now();
    await playRoute(page, `/aftersign/?slot=act-two-control-${id}&player=e2e-${id}`, actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"), { inViewport: true });
    const continueButton = page.getByRole("button", { name: "Continue to Act II" });
    await expectVisibleInViewport(page, continueButton);
    // Hold the Act II opening save so the pending state is observable before
    // the opening renders (it renders only once that save lands, #3488).
    let releaseSave!: () => void;
    const saveHeld = new Promise<void>((resolve) => { releaseSave = resolve; });
    const saveRoute = "**/aftersign/save/**";
    await page.route(saveRoute, async (route) => {
      const request = route.request();
      if (request.method() === "PUT") {
        let beat: unknown;
        try {
          beat = (request.postDataJSON() as { payload?: { beat?: unknown } } | null)?.payload?.beat;
        } catch {
          beat = undefined;
        }
        if (beat === "episode-two-act-two-take-opening") await saveHeld;
      }
      await route.continue();
    });
    await continueButton.tap({ timeout: WAIT });

    const pending = page.locator('button[data-episode-two-next-step="act-two-continuation"][data-continuation-state="pending"]');
    await expect(pending).toHaveText("Opening Act II…", { timeout: 300 });
    await expect(pending).toBeDisabled();
    await expect(pending).toHaveAttribute("aria-busy", "true");
    await expect(page.locator('[data-continuation="episode-two-act-two-opening"]')).toHaveCount(0);
    releaseSave();
    await expect(page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]')).toBeVisible({ timeout: WAIT });
  });

  test("observes continuation acknowledgement from a visible pointer tap before Act II", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const id = Date.now();
    await playRoute(page, `/aftersign/?slot=act-two-pointer-ack-${id}&player=e2e-${id}`, actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"), { inViewport: true });
    const continueButton = page.getByRole("button", { name: "Continue to Act II" });
    await expectVisibleInViewport(page, continueButton);
    // Hold the Act II opening save so the acknowledgement is observable
    // before the opening renders (#3488).
    let releaseSave!: () => void;
    const saveHeld = new Promise<void>((resolve) => { releaseSave = resolve; });
    await page.route("**/aftersign/save/**", async (route) => {
      const request = route.request();
      if (request.method() === "PUT") {
        let beat: unknown;
        try {
          beat = (request.postDataJSON() as { payload?: { beat?: unknown } } | null)?.payload?.beat;
        } catch {
          beat = undefined;
        }
        if (beat === "episode-two-act-two-take-opening") await saveHeld;
      }
      await route.continue();
    });
    // A real pointer tap at the control's visible on-screen centre.
    const box = await continueButton.boundingBox();
    expect(box, "Continue to Act II should have an on-screen box").not.toBeNull();
    await page.touchscreen.tap(box!.x + box!.width / 2, box!.y + box!.height / 2);

    const pending = page.locator('button[data-episode-two-next-step="act-two-continuation"][data-continuation-state="pending"]');
    await expect(pending).toBeVisible({ timeout: 300 });
    await expect(pending).toHaveText("Opening Act II…");
    await expect(page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]')).toHaveCount(0);
    releaseSave();
    await expect(page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]')).toBeVisible({ timeout: WAIT });
  });

  test("names Episode 1 in the Bell Archive Act II header", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const id = Date.now();
    await playRoute(
      page,
      `/aftersign/?slot=bell-archive-header-${id}&player=e2e-${id}`,
      bellArchiveOffer("blunt"),
      { inViewport: true },
    );
    const archive = page.locator('button[data-orra-payback-action="carry-name-to-bell-archive"]');
    await tapVisible(page, archive);
    const name = page.locator('button[data-maud-name-choice="archive-decoy"]');
    await tapVisible(page, name);
    await expect(page.locator(".maud-bell-archive__ending h2")).toHaveText("Episode 1 — Act II — Bell Archive");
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
        ? "I know where to begin by the quiet door."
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
      // #3769 — the Act II card no longer claims a false ending; it points at
      // the visible "Enter the first door" continuation below.
      await expect(continued).toHaveText("The next story beat is waiting beyond the first door. Your progress is saved; continue when you are ready.");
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
      await expect(nextBeat).toContainText("step through when you are ready to go on");
    await expect(nextBeat).not.toContainText(/no further story|end of Episode 2 for now/i);
    await expect(nextBeat.getByRole("button", { name: "Step through the first door" })).toBeVisible();
      await expect(nextBeat.locator('[data-episode-two-continuation-outcome="entered-first-door"]'))
        .toHaveText("You enter the first door. Your progress is saved, and a future episode will continue from here.");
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
      await expect(restoredNextBeat).toContainText("step through when you are ready to go on");
    await expect(restoredNextBeat).not.toContainText(/no further story|end of Episode 2 for now/i);
      await expect(restoredNextBeat.locator('[data-episode-two-continuation-outcome="entered-first-door"]'))
        .toHaveText("You enter the first door. Your progress is saved, and a future episode will continue from here.");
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
      // #3670 — the letter choice no longer ends the episode: it offers a
      // forward step into Act III instead of the old terminal copy.
      const actThreeContinue = reloadedNextBeat.getByRole("button", { name: "Carry the letter into Act III" });
      await expectVisibleInViewport(restoredPage, actThreeContinue);
      await expect(reloadedNextBeat.locator('[data-episode-two-ending-title="true"]')).toHaveCount(0);
      // #3635 — recovery controls stay visible: replay in this card and
      // Start fresh below it.
      const terminalReplay = reloadedNextBeat.getByRole("button", { name: "Replay Act II question (rewinds)" });
      const startFresh = restoredPage.locator("#resetButton");
      await expectVisibleInViewport(restoredPage, terminalReplay);
      await expect(startFresh).toHaveText("Start fresh");
      await expectVisibleInViewport(restoredPage, startFresh);
      await expect(reloadedNextBeat.locator("[data-first-door-letter]")).toHaveCount(0);
      // #3632 F2 — at the reported terminal state, arming Start fresh must
      // warn before erasing; cancel keeps the run so the replay check below holds.
      await expect(restoredPage.locator("#resetWarning")).toBeHidden();
      await tapVisible(restoredPage, restoredPage.locator("#resetButton"));
      await expect(restoredPage.locator("#resetButton")).toHaveText("Confirm start fresh");
      await expect(restoredPage.locator("#resetWarning")).toHaveText("This erases your progress and resets your sound setting");
      await expectVisibleInViewport(restoredPage, restoredPage.locator("#resetWarning"));
      await tapVisible(restoredPage, restoredPage.locator("#cancelResetButton"));
      await expect(restoredPage.locator("#resetWarning")).toBeHidden();
      await expect(actThreeContinue).toBeVisible();
      const replayQuestion = reloadedNextBeat.getByRole("button", { name: "Replay Act II question (rewinds)" });
      await expectVisibleInViewport(restoredPage, replayQuestion);
      await replayQuestion.tap({ timeout: WAIT });
      const restoredOpening = restoredPage.locator(`[data-act-two-opening-id="episode-two-act-two-${answer}-opening"]`);
      await expect(restoredOpening).toContainText("Unaddressed Child: Where do you begin?", { timeout: WAIT });
      await restoredContext.close();
    });
  }
});
