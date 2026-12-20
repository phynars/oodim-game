import { expect, test } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { nextJob } from "./helpers/routes";

// #3561: a blind phone player at Io's next-job beat (after a blunt return)
// found Start fresh cut off at the bottom of a 390x844 screen, with the
// "scroll for more controls" cue showing. Every control on that beat,
// the reset row included, must sit inside the viewport without scrolling.
const PHONE = { width: 390, height: 844 } as const;

test.describe("AFTERSIGN next-job beat keeps Start fresh in the phone fold", () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

  test("Start fresh is fully visible at io-next-job without scrolling", async ({ page }) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const url = `/aftersign/?player=next-job-reset-fold-${id}&slot=next-job-reset-fold-${id}`;
    await playRoute(page, url, nextJob("blunt"));
    await expect(page.locator('[data-beat-id="io-next-job"]')).toBeVisible();
    await expect(page.locator("#deliverButton")).toBeVisible();

    await page.evaluate(() => window.scrollTo(0, 0));
    const reset = page.locator(".slice-save-controls #resetButton");
    await expect(reset).toBeVisible();
    const box = await reset.boundingBox();
    expect(box, "Start fresh has a layout box").not.toBeNull();
    expect(box!.y, "Start fresh top is on screen").toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height, "Start fresh bottom is above the 844px fold").toBeLessThanOrEqual(PHONE.height);
    await expect(page.locator("html")).not.toHaveAttribute("data-more-below", "true");

    // The fitted control is the real one: a touch on it arms the reset.
    await reset.tap();
    await expect(reset).toHaveText("Confirm start fresh");
  });
});
