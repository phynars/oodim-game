import { expect, test } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { nextJob } from "./helpers/routes";

// #3144: at io-next-job the vigil tray stays offered (#2577 / #2724 AC-5), but
// it must read as a separate end-of-episode decision, never as a job step, and
// it must stay reachable once the red-tag job is accepted.
test.describe("next-job board keeps the packet path unambiguous (#3144)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("vigil tray is labelled apart from the job and stays reachable after Take the second packet", async ({ page }) => {
    const id = `next-job-${Date.now()}`;
    const url = `/aftersign/?slot=${id}&player=${id}`;
    await playRoute(page, url, nextJob("blunt"));

    const tray = page.locator("#vigilChoice");
    await expect(page.locator('[data-beat-id="io-next-job"]')).toBeVisible();
    await expect(tray).toHaveAttribute("data-visible", "true");
    await expect(tray.locator(".route-choice-label")).toHaveText(
      "Saint Orra's vigil — continue to the Unlit Door",
    );
    await expect(tray).toHaveClass(/episode-ending-choice/);
    // Exactly one control claims the job's next step, and it is not in the tray.
    await expect(page.locator('[data-aftersign-choice-kind="primary"]')).toHaveCount(1);
    await expect(tray.locator('[data-aftersign-choice-kind="primary"]')).toHaveCount(0);

    const take = page.getByRole("button", { name: /Take the second packet/ });
    await expect(take).toBeVisible();
    await expect(take).toHaveText(/red tag/i);
    await take.tap();
    await expect(page.locator("#line")).toContainText(/red tag/i);

    // Accepting the red tag resets delivery.outcome to "unknown"; the ending
    // must still be reachable from here.
    await expect(tray).toHaveAttribute("data-visible", "true");
    // #3265: the vigil actions sit behind one opener until the player taps it.
    const opener = page.locator("#openVigilChoiceButton");
    await expect(opener).toBeVisible();
    await expect(page.locator("#lightVigilButton")).toBeHidden();
    await opener.tap();
    const light = page.getByRole("button", { name: /Light the vigil/ });
    const spare = page.getByRole("button", { name: /Spare the vigil/ });
    await light.scrollIntoViewIfNeeded();
    await expect(light).toBeVisible();
    await expect(light).toBeEnabled();
    await expect(spare).toBeEnabled();
  });
});
