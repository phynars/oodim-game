import { expect, test } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { returnTone } from "./helpers/routes";

const unique = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const PHONE_VIEWPORT = { width: 390, height: 844 };

// Runtime premise: the registered route ends on Io's visible return-tone
// controls. This spec taps one and verifies the renderer retains all three
// committed tone controls and exactly one enabled next-job continuation.
test.describe("AFTERSIGN return-tone choice persistence", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  for (const selectedReason of ["kind", "evasive", "blunt"]) {
    test(`keeps every return tone visible after a ${selectedReason} commitment`, async ({ page }) => {
      test.setTimeout(90_000);
      const slot = unique("return-tone");
      await playRoute(page, `/aftersign/?slot=${slot}&player=${unique("player")}`, returnTone());

      const selected = page.locator(`button[data-return-reason="${selectedReason}"]`);
      await expect(selected).toBeVisible();
      await selected.click();

      for (const reason of ["kind", "evasive", "blunt"]) {
        const choice = page.locator(`button[data-return-reason="${reason}"]`);
        await expect(choice, `${reason} remains visible after the choice`).toBeVisible();
        await expect(choice, `${reason} is no longer actionable after the choice`).toBeDisabled();
        await expect(choice, `${reason} selection marker is accurate`).toHaveAttribute(
          "aria-pressed",
          String(reason === selectedReason),
        );
      }

      const nextJob = page.locator('button[data-choice-id="ask-for-next-job"]');
      await expect(nextJob).toHaveCount(1);
      await expect(nextJob).toBeVisible();
      await expect(nextJob).toBeEnabled();
      await nextJob.click();
      await expect(page.locator("#bluntReturnToneRecord")).toHaveCount(0);
    });
  }
});
