import { expect, test, type Page } from "@playwright/test";
import { playSteps } from "./helpers/route";
import { packetChoice } from "./helpers/routes";

const PHONE_VIEWPORT = { width: 390, height: 844 };

async function advanceFromKindReturn(page: Page): Promise<void> {
  const slot = `return-tone-dialogue-${Date.now()}`;
  await playSteps(
    page,
    `/aftersign/?slot=${slot}&player=e2e-${slot.slice(-6)}`,
    packetChoice().steps,
  );

  await page.getByRole("button", { name: "I listened" }).click();
  await page.getByRole("button", { name: "Deliver packet" }).click();
  await page.getByRole("button", { name: "Return to Io" }).click();
  await page.getByRole("button", { name: "Kind return" }).click();
  await expect(page.locator("#deliverButton")).toHaveText("Ask for next job");
  await page.getByRole("button", { name: "Ask for next job" }).click();
}

test.describe("AFTERSIGN return-tone next-job dialogue", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  test("a phone player reaches Io's next-job dialogue without developer-style disclosure", async ({ page }) => {
    await advanceFromKindReturn(page);

    await expect(page.locator("#ioNextJobToneDisclosure")).toHaveCount(0);
    await expect(page.locator("#line")).not.toContainText("changes Io's wording");
    await expect(page.locator("#line")).toContainText("You came back gentle.");
    await expect(page.locator("#packetButton")).toHaveText("Red tag — Saint Orra");
  });
});
