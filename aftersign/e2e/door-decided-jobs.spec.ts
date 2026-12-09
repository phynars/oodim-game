import { expect, test, type Page } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { doorChoices } from "./helpers/routes";

// #2920: each Unlit Door choice decides a distinct Episode 2 job at the Night
// Post. Plays to it with visible taps at 390x844, accepts, reloads. Ids mirror
// aftersign/src/episodeTwoJobs.js EPISODE_TWO_JOBS.
const CASES = [
  ["keep-official-record", "ep2-ledger-run", "ep2-sealed-ledger"],
  ["protect-private-lie", "ep2-quiet-envelope", "ep2-unmarked-envelope"],
  ["hang-new-sign", "ep2-new-sign", "ep2-fresh-paint-sign"],
] as const;

test.describe("Door-decided Episode 2 jobs (#2920)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  for (const [door, jobId, deliveryId] of CASES) {
    test(`plays and reloads ${jobId} after ${door}`, async ({ page }) => {
      test.setTimeout(240_000);
      const n = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      const url = `/aftersign/?slot=door-job-${door}-${n}&player=e2e-${n}`;
      await playRoute(page, url, doorChoices("kind", "remembered-name"));
      await tap(page, `button[data-choice-id="${door}"]:not([disabled])`);
      await tap(page, "#beginEpisodeTwo:not([disabled])");

      const job = page.locator(`#episodeTwoJob[data-episode-two-job-id="${jobId}"]`);
      await expect(job).toBeVisible({ timeout: WAIT });
      await tap(page, "#acceptEpisodeTwoJob:not([disabled])");
      await expect(job).toHaveAttribute("data-episode-two-delivery-id", deliveryId);

      await page.reload({ waitUntil: "load" });
      await expect(job).toBeVisible({ timeout: WAIT });
      await expect(job).toHaveAttribute("data-episode-two-delivery-id", deliveryId);
      await expect(page.locator("#acceptEpisodeTwoJob")).toBeDisabled();
    });
  }
});

const WAIT = 15_000;

async function tap(page: Page, selector: string): Promise<void> {
  const control = page.locator(selector);
  await expect(control).toBeVisible({ timeout: WAIT });
  await control.tap();
}
