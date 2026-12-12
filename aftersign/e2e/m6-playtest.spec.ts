import { expect, test } from "@playwright/test";
import { m6EpisodeTwoJob } from "./helpers/routes";
import { playRoute, settledState } from "./helpers/route";
import { MOBILE, WAIT, assertEnding, assertFreshContext, tapAdvance } from "./m6-playtest.helpers";

// M6 playtest gate (#2929): visible taps only, boot -> Episode 2 Act I end card.
const CASES = [
  ["safe", "keep-official-record", "ep2-ledger-run", "The Ledger Run", "take"],
  ["risky", "protect-private-lie", "ep2-quiet-envelope", "The Quiet Envelope", "refuse"],
  ["safe", "hang-new-sign", "ep2-new-sign", "The New Sign", "take"],
] as const;

test.describe("M6 phone playtest (#2929)", () => {
  test.use(MOBILE);

  for (const [route, door, jobId, jobName, answer] of CASES) {
    test(`${jobId} reaches the Act I card after Niko ${answer}s`, async ({ page, browser }) => {
      test.setTimeout(240_000);
      const token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
      await page.goto(`/aftersign/?slot=m6-${route}-${token}&player=m6-${token}`, { waitUntil: "load" });

      // Every route tap and newly revealed control must be wholly in view.
      await playRoute(page, page.url(), m6EpisodeTwoJob(route, door), { inViewport: true, revealedInView: true });
      await expect(page.locator(`#episodeTwoJob[data-episode-two-job-id="${jobId}"]`)).toBeVisible({ timeout: WAIT });
      const acceptButton = page.locator("#acceptEpisodeTwoJob:not([disabled])");
      await expect(acceptButton).toBeInViewport({ ratio: 1 });
      await tapAdvance(page, "#acceptEpisodeTwoJob:not([disabled])", "#nikoThread");

      await expect(page.locator("#nikoThread")).toBeVisible({ timeout: WAIT });
      // The deciding answer is tapped here in the spec, the way the player taps it.
      const answerButton = page.locator(`[data-niko-shortcut-choice="${answer}"]`);
      await expect(answerButton).toBeVisible({ timeout: WAIT });
      await expect(answerButton).toBeInViewport({ ratio: 1 });
      await tapAdvance(page, `[data-niko-shortcut-choice="${answer}"]`, '[data-ending-id="episode-two-act-one"]');

      await assertEnding(page, jobName, answer);
      // The fresh context must read the durable save, so wait for it to land.
      const params = new URL(page.url()).searchParams;
      await settledState(page, { player: params.get("player")!, slot: params.get("slot")! });
      await assertFreshContext(browser, page.url(), jobName, answer);
    });
  }
});
