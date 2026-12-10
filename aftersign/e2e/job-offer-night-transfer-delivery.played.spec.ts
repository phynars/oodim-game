import { expect, test } from "@playwright/test";
import { playSteps } from "./helpers/route";
import { nextJob } from "./helpers/routes";

const WAIT_MS = 10_000;
const COLD_START_MS = 60_000;

// playSteps taps each route step, so the context needs touch.
test.use({ hasTouch: true });

test("a player-selected night transfer is the delivery shown by the next visible packet control", async ({ page }) => {
  test.setTimeout(COLD_START_MS);
  const slot = `night-transfer-delivery-${Date.now()}`;
  // First delivery returned kindly: Io's next-job beat is on screen.
  await playSteps(page, `/aftersign/?slot=${slot}&player=e2e-${slot.slice(-6)}`, nextJob("kind").steps);

  const viewNextJobs = page.getByRole("button", { name: "View next jobs" });
  await expect(viewNextJobs).toBeVisible({ timeout: WAIT_MS });
  await viewNextJobs.click();
  const offer = page.locator("#job-offer-job-night-transfer");
  await expect(offer).toBeVisible({ timeout: WAIT_MS });
  await offer.click();
  const deliver = page.locator('button[data-choice-id="deliver-packet"]:not([disabled])').first();
  await expect(deliver).toBeVisible({ timeout: WAIT_MS });
  await deliver.click();
  await expect(page.locator("#line")).toHaveText(
    "Done. Night transfer delivered by the side road. I set its mark beside your name. When you return, I will know the courier who carried it.",
  );
  await expect(page.locator("#packetButton")).toHaveText("Night transfer");
});
