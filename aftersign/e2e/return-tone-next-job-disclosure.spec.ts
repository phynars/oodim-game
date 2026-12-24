import { expect, test } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { nextJob } from "./helpers/routes";

const PHONE_VIEWPORT = { width: 390, height: 844 };

test.describe("AFTERSIGN return-tone next-job dialogue", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  test("a phone player reaches Io's next-job dialogue without developer-style disclosure", async ({ page }) => {
    const slot = `return-tone-dialogue-${Date.now()}`;
    // nextJob("kind") plays the first delivery, a kind return and "Ask for
    // next job", and ends on beat("io-next-job").
    await playRoute(page, `/aftersign/?slot=${slot}&player=e2e-${slot.slice(-6)}`, nextJob("kind"));

    await expect(page.locator("#ioNextJobToneDisclosure")).toHaveCount(0);
    await expect(page.locator("#line")).not.toContainText("changes Io's wording");
    await expect(page.locator("#line")).toContainText("You came back gentle.");
    await expect(page.locator("#packetButton")).toHaveText("Red tag — Saint Orra · Keep the seal");
  });
});
