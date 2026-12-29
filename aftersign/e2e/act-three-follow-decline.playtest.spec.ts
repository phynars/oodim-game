import { expect, test, type Browser, type Page } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { actOneEnd } from "./helpers/routes";
import {
  PHONE,
  CONTINUE_TO_ACT_TWO,
  TEST_TIMEOUT,
  WAIT,
  tap,
  tapVisible,
  trackPendingSaves,
  closeAfterSavesSettle,
} from "./helpers/actTwoContinuation";

// #3705 — after the Act III letter delivery, the player answers the
// Unaddressed Child with a visible Follow / Decline tap. Each answer shows
// its own line, then the E2 end card; the answer survives a reload.
const FOLLOW_LINE = "Unaddressed Child: Then walk with me. The next door has your name on it too.";
const DECLINE_LINE = "Unaddressed Child: Then I'll go on alone. Remember that you let me.";

test.describe("Act III follow/decline (#3705)", () => {
  test.use(PHONE);

  const reachDelivered = async (page: Page, branch: "read-name" | "pocket-unread") => {
    const id = `${branch}-${Date.now()}`;
    const url = `/aftersign/?slot=act-three-follow-${id}&player=e2e-${id}`;
    await playRoute(page, url, actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"), { inViewport: true });
    await tap(page, CONTINUE_TO_ACT_TWO);
    const opening = page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]');
    await tapVisible(page, opening.getByRole("button", { name: /I know where to begin/ }));
    await tapVisible(page, opening.getByRole("button", { name: "Enter the first door" }));
    await tapVisible(page, page.getByRole("button", { name: "Step through the first door" }));
    await tapVisible(page, page.getByRole("button", { name: branch === "read-name" ? "Read the name on the letter" : "Pocket it unread" }));
    await tapVisible(page, page.getByRole("button", { name: "Carry the letter into Act III" }));
    await tapVisible(page, page.getByRole("button", {
      name: branch === "read-name" ? "Hand the clerk the letter you read" : "Give the Child the sealed letter",
    }));
    await expect(page.locator(`[data-act-three-reaction="${branch}"]`)).toBeVisible({ timeout: WAIT });
    return url;
  };

  const freshPhonePage = async (browser: Browser) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    return { context, page: await context.newPage() };
  };

  test("offers Follow and Decline before the end card, and each shows its own line", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    const cases = [
      { branch: "read-name", label: "Follow the Child", id: "follow", line: FOLLOW_LINE, other: DECLINE_LINE },
      { branch: "pocket-unread", label: "Decline and stay", id: "decline", line: DECLINE_LINE, other: FOLLOW_LINE },
    ] as const;
    for (const { branch, label, id, line, other } of cases) {
      await reachDelivered(page, branch);
      // Before the answer: both controls are visible and the end card is not.
      await expect(page.getByRole("button", { name: "Follow the Child" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Decline and stay" })).toBeVisible();
      await expect(page.locator('[data-episode-two-completion-title="true"]')).toHaveCount(0);

      await tapVisible(page, page.getByRole("button", { name: label }));
      await expect(page.locator(`[data-act-three-child-response="${id}"]`)).toHaveText(line, { timeout: WAIT });
      await expect(page.getByText(other)).toHaveCount(0);
      const finale = page.locator('[data-episode-two-completion-title="true"]');
      await expect(finale).toHaveText("Episode 2 finale");
      await expect(finale).toBeInViewport();
      await expect(page.locator('[data-act-three-continuation="content-complete"]')).toContainText(
        "This is the final screen for Episode 2. There is no further interactive story yet; your progress is saved, and you can safely leave this page until a future episode continues from here.",
      );
      // #3739: from the top of the page, every end-card control fits the
      // 844px fold and the "Scroll for more controls" cue is not shown.
      await page.evaluate(() => window.scrollTo(0, 0));
      const startFresh = page.locator(".slice-save-controls #resetButton");
      await expect(startFresh).toBeVisible();
      const startFreshBox = await startFresh.boundingBox();
      expect(startFreshBox, `Start fresh must have a visible tap target after ${label}`).not.toBeNull();
      expect(startFreshBox!.y, `Start fresh top must be on screen after ${label}`).toBeGreaterThanOrEqual(0);
      expect(startFreshBox!.y + startFreshBox!.height, `Start fresh must fit without scrolling after ${label}`).toBeLessThanOrEqual(844);
      await expect(page.locator("html")).not.toHaveAttribute("data-more-below", "true");
      // The whole end card fits the phone: nothing is left to swipe up to
      // (the player swiped 400px on this screen). 2px absorbs sub-pixel
      // rounding of the button row.
      const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      expect(overflow, `the Episode 2 end card must not scroll after ${label}`).toBeLessThanOrEqual(2);
      await expect(page.getByRole("button", { name: "Follow the Child" })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Decline and stay" })).toHaveCount(0);
    }
  });

  for (const { branch, label, id, line } of [
    { branch: "read-name", label: "Decline and stay", id: "decline", line: DECLINE_LINE },
    { branch: "pocket-unread", label: "Follow the Child", id: "follow", line: FOLLOW_LINE },
  ] as const) {
    test(`restores the ${label} answer and the end card in a fresh context`, async ({ page, browser }) => {
      test.setTimeout(TEST_TIMEOUT * 2);
      const pendingSaves = trackPendingSaves(page);
      const url = await reachDelivered(page, branch);
      await tapVisible(page, page.getByRole("button", { name: label }));
      await expect(page.locator(`[data-act-three-child-response="${id}"]`)).toHaveText(line, { timeout: WAIT });
      await closeAfterSavesSettle(page, pendingSaves);

      const restored = await freshPhonePage(browser);
      await restored.page.goto(url, { waitUntil: "load" });
      await expect(restored.page.locator(`[data-act-three-child-response="${id}"]`)).toHaveText(line, { timeout: WAIT });
      await expect(restored.page.locator('[data-episode-two-completion-title="true"]')).toHaveText("Episode 2 finale");
      await expect(restored.page.getByRole("button", { name: "Follow the Child" })).toHaveCount(0);
      await expect(restored.page.getByRole("button", { name: "Decline and stay" })).toHaveCount(0);
      await restored.context.close();
    });
  }
});
