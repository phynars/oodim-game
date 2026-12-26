import { expect, test } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { reportedNextJobsPrelude } from "./helpers/routes";

const PHONE = { width: 390, height: 844 } as const;

async function expectNoFalseOverflowCue(page: import("@playwright/test").Page): Promise<void> {
  await page.evaluate(() => window.scrollTo(0, 0));
  const reset = page.locator(".slice-save-controls #resetButton");
  await expect(reset).toBeVisible();
  const box = await reset.boundingBox();
  expect(box, "Start fresh has a layout box").not.toBeNull();
  expect(box!.y + box!.height, "Start fresh bottom is above the 844px fold").toBeLessThanOrEqual(PHONE.height);
  await expect(page.locator("html")).not.toHaveAttribute("data-more-below", "true");
}

test.describe("AFTERSIGN reported next-jobs board does not falsely advertise overflow (#3680)", () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

  test("safe/evasive route has no scroll-for-more-controls cue after View next jobs or the final return", async ({ page }) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const url = `/aftersign/?player=reported-next-jobs-${id}&slot=reported-next-jobs-${id}`;
    await playRoute(page, url, reportedNextJobsPrelude());
    await expect(page.locator('[data-beat-id="io-return-recognition"]')).toBeVisible();
    await page.locator('button[data-return-reason="evasive"]:not([disabled])').tap();
    await expect(page.locator('[data-beat-id="return-tone-choice"]')).toBeVisible();
    await page.locator('button[data-choice-id="ask-for-next-job"]:not([disabled])').tap();
    await expect(page.locator('[data-beat-id="io-next-job"]')).toBeVisible();
    await page.locator('button[data-choice-id="deliver-packet"]:not([disabled])').tap();
    await expect(page.locator('[data-beat-id="packet-offered"]')).toBeVisible();
    await expectNoFalseOverflowCue(page);

    await page.locator("#packetButton").tap();
    await page.locator('button[data-choice-id="acknowledge-kiosk"]:not([disabled])').tap();
    await page.locator('button[data-choice-id="deliver-packet"]:not([disabled])').tap();
    await page.locator('button[data-choice-id="return-to-io"]:not([disabled])').tap();
    await expect(page.locator('[data-beat-id="io-return-recognition"]')).toBeVisible();
    await expectNoFalseOverflowCue(page);
  });
});
