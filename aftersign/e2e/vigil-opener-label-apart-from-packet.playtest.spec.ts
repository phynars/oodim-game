import { expect, test } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { nextJob } from "./helpers/routes";

// #3573: at io-next-job a blind phone player read "Go to Saint Orra's vigil"
// as the control that takes the red-tag job, and "Take the second packet
// (the red tag)" as a second, competing button. The vigil opener is a
// different decision: it bypasses the second-packet errand and goes to the
// Episode 1 vigil. Its visible label must say so, so the two controls stop
// reading as two ways to take the same job.
test.describe("vigil opener is labelled apart from the second packet (#3573)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test.beforeEach(() => test.setTimeout(180_000));

  test("the vigil opener says it skips the second packet; only Take the second packet names the red tag", async ({ page }) => {
    const id = `vigil-opener-label-${Date.now()}`;
    await playRoute(page, `/aftersign/?slot=${id}&player=${id}`, nextJob("blunt"), { inViewport: true });

    const take = page.getByRole("button", { name: /^Take the second packet/ });
    const opener = page.locator("#openVigilChoiceButton");
    await expect(take).toBeVisible();
    await expect(opener).toBeVisible();

    // The opener must tell the player it is NOT the packet job.
    await expect(opener).toHaveText(/^Skip the second packet/);
    // And it must not claim the red tag, which only the job button offers.
    await expect(opener).not.toHaveText(/red tag/i);

    // Exactly one visible button names the second packet as something to take.
    await expect(page.getByRole("button", { name: /^Take the second packet/ })).toHaveCount(1);

    // The opener still leads to the vigil actions (AC-2a of #3210 stays met).
    await opener.tap();
    await expect(page.locator("#lightVigilButton")).toBeVisible();
  });
});
