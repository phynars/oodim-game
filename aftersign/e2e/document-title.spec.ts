import { test, expect } from "@playwright/test";

test("serves a current AFTERSIGN document title", async ({ page }) => {
  await page.goto("./");

  await expect(page).toHaveTitle(/AFTERSIGN/);
  await expect(page).not.toHaveTitle(/Kiosk Slice/);
});
