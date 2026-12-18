import { expect, test } from "@playwright/test";
import { tap as tapVisible } from "./helpers/playToDoor";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

test.describe("Io-to-vigil screen transition", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("replaces the scrolled Io return controls with fully visible vigil choices", async ({ page }) => {
    const slot = `issue-3537-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    const tap = (selector: string) => tapVisible(page, selector);

    await tap("#job-offer-job-safe-delivery");
    await tap("#packetButton");
    await tap('button[data-aftersign-tap-choice="take-the-long-way"]');
    await tap("#acknowledgeRouteButton");
    await tap("#deliverButton");
    await returnToIoAfterDelivery(page);
    await tap("#acknowledgeRouteButton");
    await tap("#deliverButton");
    await expect(page.locator('[data-beat-id="io-next-job"]')).toBeVisible();

    await tap('[data-aftersign-choice-kind="primary"]');
    await expect(page.locator('[data-beat-id="packet-offered"]')).toBeVisible();
    await tap('#offeredJobs button[data-offered-job-id="job-night-transfer"]');
    await tap("#packetButton");
    await tap("#acknowledgeRouteButton");
    await tap("#deliverButton");
    await returnToIoAfterDelivery(page);
    await expect(page.locator('[data-beat-id="io-return-recognition"]')).toBeVisible();

    const evasiveReturn = page.getByRole("button", { name: /evasive return/i });
    await evasiveReturn.tap();
    await page.getByRole("button", { name: "Ask for next job" }).tap();
    await expect(page.locator('[data-beat-id="io-next-job"]')).toBeVisible();
    // Saint Orra's visible opener is offered on this second-return screen.
    // Preserve a player-created page offset before tapping it.
    await page.mouse.wheel(0, 2000);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await tap("#openVigilChoiceButton");

    const oldIoControls = page.locator("#routeChoice");
    const vigil = page.locator("#vigilChoice");
    // The route choices remain mounted at this beat, so this verifies the
    // reset moves the reported stale Io group out of the phone viewport.
    await expect(oldIoControls).not.toBeInViewport();
    await expect(vigil).toBeVisible();
    await expect(page.locator("#meetOrraButton")).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#lightVigilButton")).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#spareVigilButton")).toBeInViewport({ ratio: 1 });
  });
});
