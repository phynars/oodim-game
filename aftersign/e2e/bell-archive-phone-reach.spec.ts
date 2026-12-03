import { expect, test, type Page } from "@playwright/test";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";
import { recordSaveRequests, waitForLandedClear } from "./helpers/saveRequests";

const PHONE = { width: 390, height: 844 } as const;
const WAIT = 15_000;

async function beat(page: Page, id: string) {
  await expect(page.locator(`[data-beat-id="${id}"]`)).toBeVisible({ timeout: WAIT });
}

async function tap(page: Page, selector: string) {
  const control = page.locator(selector).first();
  await expect(control).toBeVisible({ timeout: WAIT });
  await control.tap();
}

async function tapChoice(page: Page, id: string) {
  await tap(page, `button[data-choice-id="${id}"]:not([disabled])`);
}

async function reachArchive(page: Page, returnReason: "blunt" | "kind" = "blunt") {
  await beat(page, "packet-offered");
  await tap(page, '#offeredJobs button[data-offered-job-id="job-safe-delivery"]');
  await tap(page, "#packetButton");
  await beat(page, "packet-choice");
  await tapChoice(page, "acknowledge-kiosk");
  await tapChoice(page, "deliver-packet");
  await returnToIoAfterDelivery(page);
  await beat(page, "io-return-recognition");
  await tap(page, `button[data-return-reason="${returnReason}"]:not([disabled])`);
  await beat(page, "return-tone-choice");
  await tapChoice(page, "ask-for-next-job");
  await beat(page, "io-next-job");
  await tapChoice(page, "accept-second-packet");
  await tapChoice(page, "deliver-packet");
  await beat(page, "packet-offered");
  await tap(page, '#offeredJobs button[data-offered-job-id="job-night-transfer"]');
  const deliver = page.getByRole("button", { name: "Deliver packet" });
  await expect(deliver).toBeInViewport({ ratio: 1 });
  await tap(page, "#packetButton");
  await beat(page, "packet-choice");
  await tapChoice(page, "acknowledge-kiosk");
  await tapChoice(page, "deliver-packet");
  await returnToIoAfterDelivery(page);
  await beat(page, "io-return-recognition");
}

// #3264: the blind player reached the archive with the red-tag packet (Red tag ->
// Deliver red tag to Saint Orra), not by the night-transfer board.
async function reachArchiveViaRedTag(page: Page) {
  await beat(page, "packet-offered");
  await tap(page, '#offeredJobs button[data-offered-job-id="job-safe-delivery"]');
  await tap(page, "#packetButton");
  await beat(page, "packet-choice");
  await tapChoice(page, "acknowledge-kiosk");
  await tapChoice(page, "deliver-packet");
  await returnToIoAfterDelivery(page);
  await beat(page, "io-return-recognition");
  await tap(page, 'button[data-return-reason="kind"]:not([disabled])');
  await beat(page, "return-tone-choice");
  await tapChoice(page, "ask-for-next-job");
  await beat(page, "io-next-job");
  await tapChoice(page, "accept-second-packet");
  await expect(page.locator("#packetButton")).toHaveAttribute("data-packet-job", "red-tag", { timeout: WAIT });
  await tap(page, "#packetButton");
  await beat(page, "packet-choice");
  const delivery = page.locator('button[data-choice-id="deliver-packet"]:not([disabled])');
  await expect(delivery).toHaveText("Deliver red tag to Saint Orra", { timeout: WAIT });
  await delivery.tap();
  await returnToIoAfterDelivery(page);
  await beat(page, "io-return-recognition");
}

test.describe("Bell Archive phone reachability (#3084)", () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

  test("tap-only reveals remain completely in the phone viewport", async ({ page }) => {
    test.setTimeout(120_000);
    const slot = `bell-phone-reach-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}&player=${slot}`, { waitUntil: "load" });
    await reachArchive(page);

    await tap(page, 'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])');
    const name = page.locator('button[data-maud-name-choice="remembered-name"]');
    const heading = page.getByText("Maud Underbell — Bell Archive", { exact: true });
    // 0.99: the panel's io-recognition matrix3d yaw costs a sub-pixel sliver.
    await expect(heading).toBeInViewport({ ratio: 0.99 });
    await expect.poll(async () => (await heading.boundingBox())?.y ?? Infinity).toBeLessThan(PHONE.height / 2);
    await expect(name).toBeInViewport({ ratio: 1 });
    await name.tap();

    await expect(page.getByRole("button", { name: "Go to the Unlit Door" })).toBeInViewport({ ratio: 1 });
  });

  test("keeps the Bell Archive open after a same-slot second run", async ({ page }) => {
    test.setTimeout(180_000);
    const slot = `bell-reset-${Date.now()}`;
    const saveLog = recordSaveRequests(page);
    await page.goto(`/aftersign/?slot=${slot}&player=${slot}`, { waitUntil: "load" });

    await reachArchive(page, "kind");
    await tap(page, 'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])');
    await tap(page, 'button[data-maud-name-choice="remembered-name"]');

    const reset = page.locator(".slice-save-controls #resetButton");
    await expect(reset).toBeVisible({ timeout: WAIT });
    await reset.tap();
    await expect(reset).toHaveText("Confirm start fresh");
    const clearsBefore = saveLog.landedClears;
    await reset.tap();
    await waitForLandedClear(page, saveLog, clearsBefore);

    await reachArchive(page, "blunt");
    await tap(page, 'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])');
    const heading = page.getByText("Maud Underbell — Bell Archive", { exact: true });
    // The Io-return `#orraPaybackAction` button stays mounted, disabled and
    // stamped committed (orra-payback.playtest.spec.ts requires that). The
    // regression is the Episode 1 card's handoff re-appearing beside Maud.
    const carry = page.locator(
      '#episodeOneEnding button[data-orra-payback-action="carry-name-to-bell-archive"]:not(#orraPaybackAction)',
    );
    await expect.poll(async () => heading.isVisible(), { timeout: 3_000 }).toBe(true);
    await expect.poll(async () => carry.count(), { timeout: 3_000 }).toBe(0);
    // Let any queued terminal-card renders flush (frame-quiesced, not
    // wall-clock): a stale handoff would be re-appended within these frames.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          let frames = 0;
          const step = () => (++frames >= 120 ? resolve() : requestAnimationFrame(step));
          requestAnimationFrame(step);
        }),
    );
    await expect(heading).toBeVisible();
    await expect(carry).toHaveCount(0);
  });
  test("red-tag path: Carry the name brings the archive question into view (#3264)", async ({ page }) => {
    test.setTimeout(120_000);
    const slot = `bell-redtag-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}&player=${slot}`, { waitUntil: "load" });
    await reachArchiveViaRedTag(page);

    await tap(page, 'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])');
    const heading = page.getByText("Maud Underbell — Bell Archive", { exact: true });
    const name = page.locator('button[data-maud-name-choice="remembered-name"]');
    // No manual swipe: the archive question must arrive on screen by itself.
    await expect(heading).toBeInViewport({ ratio: 0.99, timeout: WAIT });
    await expect(name).toBeInViewport({ ratio: 1, timeout: WAIT });
  });
});
