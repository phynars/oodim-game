import { expect, test, type Page } from "@playwright/test";
import { playSteps } from "./helpers/route";
import { packetChoice } from "./helpers/routes";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

// #3250 — the daily playtest's path: first job with "I listened" and a
// route-risk pick, deliver, Return to Io, Evasive return, Ask for next job,
// View next jobs, then tap the red tag. The new job's route
// choice must start clean: no "Selected route: …" receipt carried from the
// first job, and "I listened" not pressed.

const WAIT_MS = 15_000;

const beatOf = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game?: { scene?: { beat?: string } } }).__game?.scene?.beat);

async function waitForBeat(page: Page, beat: string): Promise<void> {
  await expect.poll(() => beatOf(page), { timeout: WAIT_MS }).toBe(beat);
}

async function tapVisible(page: Page, selector: string): Promise<void> {
  const button = page.locator(selector).first();
  await expect(button).toBeVisible({ timeout: WAIT_MS });
  await expect(button).toBeEnabled();
  await button.tap();
}

test.describe("AFTERSIGN next job clears the first job's route selection (#3250)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test.describe.configure({ timeout: 90_000 });

  test("Evasive return → red tag starts with no carried route receipt or listened selection", async ({ page }) => {
    const slot = `next-job-clears-route-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await playSteps(page, `/aftersign/?slot=${slot}&player=e2e-${slot.slice(-6)}`, packetChoice().steps);
    await waitForBeat(page, "packet-choice");

    // First job: I ran early, then I listened, then a route-risk pick.
    await tapVisible(page, "#skipRouteButton");
    await tapVisible(page, "#acknowledgeRouteButton");
    await expect(page.locator("#acknowledgeRouteButton")).toHaveAttribute("aria-pressed", "true");
    const routeRisk = page.locator("#routeRiskChoice");
    await tapVisible(page, "#routeRiskChoice button");
    await expect(routeRisk.locator("[data-aftersign-route-memory-confirmation]")).toContainText(
      "Selected route:",
      { timeout: WAIT_MS },
    );

    // Deliver, Return to Io, Evasive return, Ask for next job.
    await tapVisible(page, 'button[data-choice-id="deliver-packet"]:not([disabled])');
    await returnToIoAfterDelivery(page);
    await expect(page.locator("#skipRouteButton")).toHaveText("Evasive return");
    await tapVisible(page, "#skipRouteButton");
    await waitForBeat(page, "return-tone-choice");
    await expect(page.locator("#deliverButton")).toHaveText("Ask for next job");
    await tapVisible(page, "#deliverButton");
    await waitForBeat(page, "io-next-job");

    // View next jobs → tap the red tag. (#3615: "Deliver packet" here
    // delivers the red tag outright, after which its spent seal control is
    // hidden; the new job's route choice is opened by tapping the tag first.)
    await expect(page.locator("#deliverButton")).toHaveText("View next jobs");
    await tapVisible(page, "#deliverButton");
    await waitForBeat(page, "packet-offered");
    await expect(page.locator("#deliverButton")).toHaveText("Deliver packet");
    // pacing: player-speed gap before the red-tag tap, as in the reported phone playtest
    await page.waitForTimeout(800);
    await expect(page.locator("#packetButton")).toHaveText("Red tag — Saint Orra · Keep the seal");
    await tapVisible(page, "#packetButton");
    await waitForBeat(page, "packet-choice");

    const listened = page.locator("#acknowledgeRouteButton");
    await expect(listened).toBeVisible({ timeout: WAIT_MS });
    await expect(listened).toHaveText("I listened");
    await expect(listened).not.toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#skipRouteButton")).not.toHaveAttribute("aria-pressed", "true");
    await expect(routeRisk.locator("[data-aftersign-route-memory-confirmation]")).toHaveCount(0);
    await expect(routeRisk).not.toContainText("Selected route:");
  });
});
