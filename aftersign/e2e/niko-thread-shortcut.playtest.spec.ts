import { expect, test, type Browser, type Page } from "@playwright/test";
import { playToDoor } from "./helpers/playToDoor";

const WAIT = 15_000;

// Served phone playtest: uses only visible taps through both Niko outcomes.
test.describe("Niko Thread shortcut continuation (#2953)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  for (const [route, routeText, answer, answerText, door, jobName] of [
    // #2988: Niko names the authored first-run route label, not a class.
    ["safe", "You kept to Lit stair — under Io's window.", "take", "Take the shortcut", "keep-official-record", "The Ledger Run"],
    ["risky", "You took Cut past the bell rope.", "refuse", "Refuse the shortcut", "protect-private-lie", "The Quiet Envelope"],
    ["safe", "You kept to Lit stair — under Io's window.", "take", "Take the shortcut", "hang-new-sign", "The New Sign"],
  ] as const) {
    test(`names the ${route} route and ends ${jobName} after Niko ${answer}s`, async ({ page, browser }) => {
      test.setTimeout(240_000);
      const token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
      await page.goto(`/aftersign/?slot=niko-${route}-${token}&player=niko-${token}`, { waitUntil: "load" });
      await playToDoor(page, door, { route, assertShortcutEnabled: true });
      await tap(page, "#acceptEpisodeTwoJob:not([disabled])");
      const niko = page.locator("#nikoThread");
      await expect(niko).toBeVisible({ timeout: WAIT });
      await expect(niko).toHaveAttribute("data-npc", "niko-thread");
      await expect(niko.locator("[data-niko-route]")).toHaveAttribute("data-niko-route", route);
      const nameCard = niko.locator("[data-niko-name-card]");
      await expect(nameCard.locator("strong")).toHaveText("Niko Thread");
      await expect(nameCard.locator("p")).toHaveCount(1);
      // Name card sits directly before Niko's route line. toHaveJSProperty
      // cannot compare DOM nodes (it serializes them as "ref: <Node>").
      await expect(nameCard.locator("xpath=following-sibling::*[1]")).toHaveAttribute("data-niko-route", route);
      await expect(niko).toContainText(routeText);
      const choice = page.locator(`[data-niko-shortcut-choice="${answer}"]`);
      await expect(choice).toHaveText(answerText);
      await choice.tap();
      const ending = page.locator('[data-ending-id="episode-two-act-one"]');
      await expect(ending).toBeVisible({ timeout: WAIT });
      await expect(ending).toContainText("Episode 2 — Act I");
      await expect(ending).toContainText(jobName);
      await expect(ending).toHaveAttribute("data-niko-shortcut-answer", answer);
      await expect(ending.locator('[data-npc="niko-thread"]')).toContainText(
        answer === "take" ? "registry clerk" : "long way",
      );
      const nextStep = ending.locator('[data-episode-two-next-step="act-two-continuation"]');
      await expect(nextStep).toBeVisible();
      await expect(nextStep).toHaveText("Continue to Act II");
      await expect(nextStep).toBeEnabled();
      await nextStep.tap();
      const opening = page.locator(`[data-act-two-opening-id="episode-two-act-two-${answer}-opening"]`);
      await expect(opening).toBeVisible({ timeout: WAIT });
      await expect(opening).toHaveAttribute("data-niko-shortcut-answer", answer);
      // lineForBeat() runs every frame; the opening must survive many frames.
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            let frames = 30;
            const step = () => (--frames <= 0 ? resolve() : requestAnimationFrame(step));
            requestAnimationFrame(step);
          }),
      );
      await expect(opening).toBeVisible();
      await expect(page.locator('#episodeOneEnding [data-ending-id="episode-two-act-one"]')).toHaveCount(0);
      await expect(page.locator("#episodeOneEnding")).toHaveAttribute(
        "data-continuation",
        "episode-two-act-two-opening",
      );
      const box = await opening.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y + box!.height).toBeLessThanOrEqual(844);
      const freshContext = await browser.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      });
      const freshPage = await freshContext.newPage();
      await freshPage.goto(page.url(), { waitUntil: "load" });
      const restoredOpening = freshPage.locator(`[data-act-two-opening-id="episode-two-act-two-${answer}-opening"]`);
      await expect(restoredOpening).toBeVisible({ timeout: WAIT });
      await expect(restoredOpening).toHaveAttribute("data-niko-shortcut-answer", answer);
      await expect(freshPage.locator('[data-ending-id="episode-two-act-one"]')).toHaveCount(0);
      await freshContext.close();
      await expect(page.locator('#episodeOneEnding[data-continuation="night-post"]')).toHaveCount(0);
      await expect(page.locator("[data-niko-shortcut-choice]")).toHaveCount(0);
      const reset = page.locator("#resetButton");
      await expect(reset).toBeVisible();
      await expect(reset).toBeEnabled();
    });
  }
});

async function tap(page: Page, selector: string): Promise<void> {
  const control = page.locator(selector);
  await expect(control).toBeVisible({ timeout: WAIT });
  await control.tap();
}
