import { expect, test } from "@playwright/test";

const unique = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;

// Runtime premise: `choose()` advances a visible return-tone tap to
// `return-tone-choice`; this spec verifies the renderer retains all three
// committed tone controls there (disabled, chosen one aria-pressed) and keeps
// exactly one enabled "Ask for next job" continuation.
for (const selectedReason of ["kind", "evasive", "blunt"]) {
  test(`keeps every return tone visible after a ${selectedReason} commitment`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto(`/aftersign/?slot=${unique("return-tone")}&player=${unique("player")}`, {
      waitUntil: "load",
    });

    await page.locator("#packetButton").click();
    await page.locator("#deliverButton").click();
    await page.locator('button[data-choice-id="return-to-io"]').click();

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
