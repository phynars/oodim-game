import { expect, test, type Locator, type Page } from "@playwright/test";

const PHONE_VIEWPORT = { width: 390, height: 844 };
const WAIT_MS = 60_000;

async function waitForBeat(page: Page, beatId: string): Promise<Locator> {
  const beat = page.locator(`[data-beat-id="${beatId}"]`);
  await expect(beat).toBeVisible({ timeout: WAIT_MS });
  return beat;
}

async function tapVisibleChoice(page: Page, choiceId: string): Promise<void> {
  const choice = page.locator(`button[data-choice-id="${choiceId}"]:not([disabled])`).first();
  await expect(choice).toBeVisible({ timeout: WAIT_MS });
  await choice.tap();
}

test.describe("AFTERSIGN untouched blue packet memory (#3348)", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });
  test.describe.configure({ timeout: 180_000 });

  test("does not recall a sealed packet that the phone player never touched", async ({ page }) => {
    const slot = `untouched-blue-packet-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await page.goto(`/aftersign/index.html?slot=${slot}`, { waitUntil: "load" });

    await waitForBeat(page, "packet-offered");
    // The visible Deliver packet control reaches delivery without touching Blue packet.
    await tapVisibleChoice(page, "deliver-packet");
    await waitForBeat(page, "packet-delivered");
    const returnToIo = page.getByRole("button", { name: "Return to Io", exact: true });
    await expect(returnToIo).toBeVisible({ timeout: WAIT_MS });
    await returnToIo.tap();
    await waitForBeat(page, "io-return-recognition");

    const kindReturn = page.getByRole("button", { name: "Kind return", exact: true });
    await expect(kindReturn).toBeVisible({ timeout: WAIT_MS });
    await kindReturn.tap();
    await waitForBeat(page, "return-tone-choice");

    const askForNextJob = page.getByRole("button", { name: "Ask for next job", exact: true });
    await expect(askForNextJob).toBeVisible({ timeout: WAIT_MS });
    await askForNextJob.tap();
    await waitForBeat(page, "io-next-job");

    const line = page.locator("#line");
    await expect(line).not.toContainText("You kept the blue packet sealed", { timeout: WAIT_MS });
    await expect(line).not.toContainText("Still sealed. Good.", { timeout: WAIT_MS });
  });
});
