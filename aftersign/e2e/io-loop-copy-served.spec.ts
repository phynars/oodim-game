import { expect, test, type Page } from "@playwright/test";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

type Outcome = "sealed" | "opened";
const WAIT_MS = 30_000;

async function waitForBeat(page: Page, beat: string): Promise<void> {
  await expect(page.locator(`[data-beat-id="${beat}"]`)).toBeVisible({ timeout: WAIT_MS });
}

async function tapChoice(page: Page, choice: string): Promise<void> {
  const control = page.locator(`button[data-choice-id="${choice}"]:not([disabled])`).first();
  await expect(control).toBeVisible({ timeout: WAIT_MS });
  await control.click();
}

async function choosePacketOutcome(page: Page, outcome: Outcome): Promise<void> {
  const packet = page.locator("#packetButton");
  await expect(packet).toBeVisible({ timeout: WAIT_MS });
  if (outcome === "sealed") {
    await packet.click();
    return;
  }
  const box = await packet.boundingBox();
  expect(box).not.toBeNull();
  const x = box!.x + box!.width / 2;
  const y = box!.y + box!.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  // allowed: opened-packet gesture is a timed press-and-hold; the hold duration is the input itself, not a state wait
  await page.waitForTimeout(450);
  await page.mouse.move(x + 12, y);
  // allowed: second half of the timed press-and-hold drag gesture (input duration, not a state wait)
  await page.waitForTimeout(450);
  await page.mouse.up();
}

async function playToLoopAffordance(
  page: Page,
  outcome: Outcome,
  deliverNext = true,
  returnReason: "kind" | "blunt" = "kind",
): Promise<void> {
  await page.goto(`/aftersign/?slot=io-loop-copy-${outcome}-${Date.now()}`, { waitUntil: "load" });
  await waitForBeat(page, "packet-offered");
  await choosePacketOutcome(page, outcome);
  await waitForBeat(page, "packet-choice");
  await tapChoice(page, "acknowledge-kiosk");
  await tapChoice(page, "deliver-packet");
  await returnToIoAfterDelivery(page);
  await waitForBeat(page, "io-return-recognition");
  await expect(
    page.locator(`button[data-return-reason="${returnReason}"]`),
  ).toBeVisible({ timeout: WAIT_MS });
  await page.locator(`button[data-return-reason="${returnReason}"]`).click();
  await waitForBeat(page, "return-tone-choice");
  await tapChoice(page, "ask-for-next-job");
  await waitForBeat(page, "io-next-job");
  if (!deliverNext) return;
  await tapChoice(page, "deliver-packet");
  await waitForBeat(page, "packet-offered");
}

test.describe("AFTERSIGN Io loop copy is served and player-driven (#2688)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  // PR #2704 review F1 — first run (no delivery-outcome fact yet): the
  // affordance renders with outcome "pending" and ioOfferCopyFor(null)'s
  // FIRST_RUN bundle. Tap the visible control and pin the return line.
  test("first-run (no packet outcome) shows the first-run loop label and return line after a visible tap", async ({ page }) => {
    await page.goto(`/aftersign/?slot=io-loop-copy-first-run-${Date.now()}`, { waitUntil: "load" });
    await waitForBeat(page, "packet-offered");
    const offerHeading = page.locator('[data-aftersign-io-offer-heading="true"]');
    await expect(offerHeading).toBeVisible({ timeout: WAIT_MS });
    await expect(offerHeading).toHaveText("One clean job. Start there.");
    const affordance = page.locator("#ioLoopAffordance");
    await expect(affordance).toHaveAttribute("data-aftersign-io-loop-outcome", "pending");
    const button = affordance.getByRole("button", { name: "Take the safe job" });
    await expect(button).toBeVisible({ timeout: WAIT_MS });
    await button.click();
    await expect(
      affordance.getByText("Bring it back sealed. We can talk when you're through.", { exact: true }),
    ).toBeVisible({ timeout: WAIT_MS });
  });

  // #2703 — heading, label and return line now come from ONE authoritative
  // bundle (aftersign/src/ioLoopCopy.js `ioOfferCopyFor`). Pin all three on
  // the served page so a drift between heading and job copy fails here.
  for (const [outcome, heading, label] of [
    ["sealed", "You kept the seal. Take the harder work.", "Take another safe job"],
    ["opened", "You opened it. The work narrows.", "Take the careful job"],
  ] as const) {
    test(`${outcome} packet shows its Io offer heading and loop label`, async ({ page }) => {
      await playToLoopAffordance(page, outcome);
      const offerHeading = page.locator('[data-aftersign-io-offer-heading="true"]');
      await expect(offerHeading).toBeVisible({ timeout: WAIT_MS });
      await expect(offerHeading).toHaveText(heading);
      const affordance = page.locator("#ioLoopAffordance");
      await expect(affordance).toHaveAttribute("data-aftersign-io-loop-outcome", outcome);
      await expect(affordance.getByRole("button", { name: label })).toBeVisible({ timeout: WAIT_MS });
    });
  }

  test("taking the visible sealed-run offer replaces an armed red tag before delivery (#3413)", async ({ page }) => {
    await playToLoopAffordance(page, "sealed", true, "blunt");
    const affordance = page.locator("#ioLoopAffordance");
    const safeJob = affordance.getByRole("button", { name: "Take another safe job" });
    await expect(safeJob).toBeVisible({ timeout: WAIT_MS });
    await safeJob.tap();

    const packet = page.locator("#packetButton");
    await expect(packet).toHaveAttribute("data-packet-job", "ledger");
    await expect(packet).toHaveText("Ledger");
    await packet.tap();
    await waitForBeat(page, "packet-choice");
    await tapChoice(page, "acknowledge-kiosk");
    await tapChoice(page, "deliver-packet");
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    await expect(page.locator("#line")).not.toContainText("Red tag delivered to Saint Orra");
  });
});
