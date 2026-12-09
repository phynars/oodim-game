import { expect, test, type Page } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { episodeTwoJob } from "./helpers/routes";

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
    await playToActOneEnd(page, `/aftersign/?slot=act-two-control-${id}&player=e2e-${id}`, "take");
    const continueButton = page.getByRole("button", { name: "Continue to Act II" });
    await tapVisible(page, continueButton);

    await expect(page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]')).toBeVisible({ timeout: WAIT });
  });

  for (const answer of ["take", "refuse"] as const) {
    test(`opens the ${answer} Act II card from the visible continuation control`, async ({ page }) => {
      test.setTimeout(TEST_TIMEOUT);
      const id = Date.now();
      await playToActOneEnd(page, `/aftersign/?slot=act-two-${answer}-${id}&player=e2e-${id}`, answer);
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
      await expect(continued).toHaveText("The next door is not open yet. To be continued.");
      await expectVisibleInViewport(page, continued);
      const endCard = opening.locator('[data-act-two-end-card="true"]');
      await expect(endCard).toContainText(`Shortcut answer: ${answer}`);
      await expect(endCard).toContainText("Where do you begin?");
      await expect(endCard).toContainText(selectedAnswerCopy);
      await expectVisibleInViewport(page, childResponse);
      await expectVisibleInViewport(page, endCard);
      // The completed card's only control is the replay button (#3263).
      await expect(opening.getByRole("button")).toHaveCount(1);
      await expect(opening.getByRole("button", { name: "Replay Act II choices" })).toBeVisible({ timeout: WAIT });
      // A new browser context has no in-memory game state, so this distinguishes
      // slot restoration from reusing the original page's in-memory state.
      const restoredContext = await page.context().browser()!.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      });
      const restoredPage = await restoredContext.newPage();
      await restoredPage.goto(`/aftersign/?slot=act-two-${answer}-${id}&player=e2e-${id}`, { waitUntil: "load" });
      const restoredOpening = restoredPage.locator(`[data-act-two-opening-id="episode-two-act-two-${answer}-opening"]`);
      await expect(restoredOpening.locator('[data-act-two-continuation="content-complete"]'))
        .toHaveText("Episode 2, Act II is complete.", { timeout: WAIT });
      await expect(restoredOpening.locator('[data-act-two-continuation="to-be-continued"]'))
        .toHaveText("The next door is not open yet. To be continued.", { timeout: WAIT });
      const restoredEndCard = restoredOpening.locator('[data-act-two-end-card="true"]');
      await expect(restoredEndCard).toContainText(`Shortcut answer: ${answer}`);
      await expect(restoredEndCard).toContainText("Where do you begin?");
      await expect(restoredEndCard).toContainText(selectedAnswerCopy);
      await expect(restoredOpening.getByRole("button")).toHaveCount(1);
      await expect(restoredOpening.getByRole("button", { name: "Replay Act II choices" })).toBeVisible({ timeout: WAIT });
      await restoredContext.close();
    });
  }

  for (const answer of ["take", "refuse"] as const) {
    test(`restores each selected Act II opening after reload (${answer})`, async ({ page }) => {
      test.setTimeout(TEST_TIMEOUT);
      const id = Date.now();
      await playToActOneEnd(page, `/aftersign/?slot=act-two-reload-${answer}-${id}&player=e2e-${id}`, answer);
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

// Opens the URL at the accepted Episode 2 job (blunt return, archive decoy,
// official record; played in CI and on the served replay with every route
// control fully in the 390x844 view before its tap, seeded in the box), then
// taps Niko's answer here, so the Act I ending card is always played.
async function playToActOneEnd(page: Page, url: string, answer: "take" | "refuse"): Promise<void> {
  await playRoute(page, url, episodeTwoJob("blunt", "archive-decoy", "keep-official-record"), { inViewport: true });
  await tap(page, answer === "take" ? 'button[data-niko-shortcut-choice="take"]' : 'button[data-niko-shortcut-choice="refuse"]');
  // The Act I ending card must be on screen before any continuation tap.
  await expect(page.locator('[data-ending-id="episode-two-act-one"]')).toBeVisible({ timeout: WAIT });
}
