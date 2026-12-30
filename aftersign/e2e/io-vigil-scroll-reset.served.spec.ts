import { expect, test } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { nextJob } from "./helpers/routes";

const WAIT_MS = 60_000;

// #3537: on the second Io return ("Ask for next job" after the evasive
// return), a phone player who had scrolled the page and then tapped
// "Go to Saint Orra's vigil" was left looking at Io's older return
// controls (#routeChoice) instead of the vigil choices.
test.describe("Io-to-vigil screen transition", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("replaces the scrolled Io return controls with fully visible vigil choices", async ({ page }) => {
    test.setTimeout(150_000);
    const id = Date.now();
    await playRoute(page, `/aftersign/?player=issue-3537-${id}&slot=issue-3537-${id}`, nextJob("evasive"));
    await expect(page.locator('[data-beat-id="io-next-job"]')).toBeVisible({ timeout: WAIT_MS });

    const opener = page.locator("#openVigilChoiceButton");
    await expect(opener).toBeVisible({ timeout: WAIT_MS });
    // Preserve a player-created page offset before tapping the opener.
    await page.mouse.wheel(0, 2000);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await opener.scrollIntoViewIfNeeded();
    await opener.tap();

    const vigil = page.locator("#vigilChoice");
    await expect(opener).toHaveAttribute("aria-expanded", "true");
    await expect(opener).toBeHidden();
    await expect(page.locator("#lightVigilButton")).toBeVisible({ timeout: WAIT_MS });
    // The route choices remain mounted at this beat, so this verifies the
    // tray pin moves the stale Io group out of the phone viewport.
    await expect(page.locator("#routeChoice")).not.toBeInViewport();
    await expect(vigil).toBeVisible();
    await expect(page.locator("#meetOrraButton")).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#lightVigilButton")).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#spareVigilButton")).toBeInViewport({ ratio: 1 });
    // #3639: this route fits every vigil choice after the player taps the
    // visible opener, so a scroll instruction would be false and misleading.
    await expect(page.locator("#vigilChoiceCue")).toBeHidden();
    // #3639: the player saw "View next jobs" at the top of the screen,
    // straddling the fixed "Release notes" control. Measure both after the
    // pin: no visible panel button may overlap the header control.
    const notes = page.locator("#releaseNotesButton");
    await expect(notes).toBeVisible();
    const notesBox = (await notes.boundingBox())!;
    const nextJobs = page.locator("#deliverButton");
    await expect(nextJobs).toHaveText("View next jobs");
    const overlaps = await page.locator(".hud .panel button").evaluateAll(
      (buttons, n) =>
        buttons
          .filter((b) => (b as HTMLElement).offsetParent !== null)
          .map((b) => ({ id: b.id || b.textContent?.trim(), r: b.getBoundingClientRect() }))
          .filter(({ r }) => r.left < n.x + n.width && r.right > n.x && r.top < n.y + n.height && r.bottom > n.y)
          .map(({ id, r }) => `${id}@${Math.round(r.left)},${Math.round(r.top)}`),
      notesBox,
    );
    expect(overlaps).toEqual([]);
    const nextBox = (await nextJobs.boundingBox())!;
    if (nextBox.y + nextBox.height > 0) expect(nextBox.y).toBeGreaterThanOrEqual(notesBox.y + notesBox.height);
  });
});
