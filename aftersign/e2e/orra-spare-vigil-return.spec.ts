import { test, expect, type Page } from "@playwright/test";
import { performPacketGesture } from "./helpers/packetGesture";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";
import { openVigilTray } from "./helpers/vigil";

const WAIT_MS = 60_000;

test.use({ viewport: { width: 390, height: 844 } });

async function waitForVersion(page: Page): Promise<void> {
  await page.waitForFunction(
    () => (window as unknown as { __game?: { version?: number } }).__game?.version === 1,
    undefined,
    { timeout: WAIT_MS },
  );
}

async function waitForBeat(page: Page, beatId: string): Promise<void> {
  await expect(page.locator(`[data-beat-id="${beatId}"]`)).toBeVisible({ timeout: WAIT_MS });
}

async function tapChoice(page: Page, choiceId: string): Promise<void> {
  const choice = page.locator(`button[data-choice-id="${choiceId}"]:not([disabled])`).first();
  await expect(choice).toBeVisible({ timeout: WAIT_MS });
  await choice.click();
}

async function playToSpareVigil(page: Page): Promise<void> {
  await waitForBeat(page, "packet-offered");
  await performPacketGesture(page, "sealed");
  await waitForBeat(page, "packet-choice");
  await tapChoice(page, "acknowledge-kiosk");
  await tapChoice(page, "deliver-packet");
  await returnToIoAfterDelivery(page);
  await waitForBeat(page, "io-return-recognition");
  const kind = page.locator('button[data-return-reason="kind"]:not([disabled])').first();
  await expect(kind).toBeVisible({ timeout: WAIT_MS });
  await kind.click();
  await waitForBeat(page, "return-tone-choice");
  await tapChoice(page, "ask-for-next-job");
  await waitForBeat(page, "io-next-job");
  await tapChoice(page, "accept-second-packet");
  // The visible vigil actions must commit their distinct labeled outcomes.
  // The phone viewport assertion guards the original report: neither button
  // may extend below the screen.
  await openVigilTray(page, WAIT_MS);
  const light = page.locator('button[data-choice-id="light-vigil"]:not([disabled])').first();
  const spare = page.locator('button[data-choice-id="spare-vigil"]:not([disabled])').first();
  await expect(light).toBeVisible({ timeout: WAIT_MS });
  await expect(spare).toBeVisible({ timeout: WAIT_MS });
  await expect(light).toHaveText("Light the vigil — continue to the Unlit Door; Orra remembers the light you kept");
  // #3552: Spare continues to the red-tag return and the Unlit Door, so
  // its label must not promise an Episode 1 ending.
  await expect(spare).toHaveText("Spare the vigil — continue to the Unlit Door; Orra remembers your mercy");
  await expect(spare).not.toContainText("end Episode 1");
  await expect(light).not.toHaveText(await spare.textContent());
  const spareBox = await spare.boundingBox();
  expect(spareBox).not.toBeNull();
  expect((spareBox?.y ?? Infinity) + (spareBox?.height ?? Infinity)).toBeLessThanOrEqual(844);
  await spare.click();
}

// Contract change (#2568): the spare-vigil ending is terminal. After
// reload the same ending card is restored, and no story-advancing
// control (including "Return to Saint Orra") is offered.
test("served spare-vigil ending survives reload as a terminal ending", async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto(`/aftersign/?slot=orra-spare-vigil-${Date.now()}`, { waitUntil: "load" });
  await waitForVersion(page);

  await playToSpareVigil(page);
  const ending = page.locator("#episodeOneEnding [data-ending-id]").first();
  await expect(ending).toBeVisible({ timeout: WAIT_MS });
  const endingId = await ending.getAttribute("data-ending-id");
  await expect(ending).toHaveAttribute("data-ending-id", "ending-vigil-spared");
  await expect(ending).toHaveAttribute("data-ending-cause", "vigil-spared");
  await expect(ending).toContainText("Saint Orra remembers your mercy");
  await expect(ending).toContainText("South district light: out");

  await page.reload({ waitUntil: "load" });
  await waitForVersion(page);
  const restored = page.locator("#episodeOneEnding [data-ending-id]").first();
  await expect(restored).toBeVisible({ timeout: WAIT_MS });
  await expect(restored).toHaveAttribute("data-ending-id", endingId as string);
  await expect(page.locator("#returnToOrra")).toHaveCount(0);
  await expect(page.locator("#packetButton")).toBeHidden();
  await expect(page.locator("#resetButton")).toBeVisible();
});
