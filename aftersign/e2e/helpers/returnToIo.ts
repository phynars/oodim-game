import { expect, type Page } from "@playwright/test";

const beat = (page: Page, id: string) => page.locator(`[data-beat-id="${id}"]`);

// main.js stamps `return-to-io` on the deliver button while the delivery
// auto-advance is still pending, labelled "Io is reading the packet…"
// (DELIVERY_PENDING_LABEL). Only the "Return to Io" label is the player's
// control, so the locator filters on it.
const returnToIoControl = (page: Page) =>
  page
    .locator('button[data-choice-id="return-to-io"]:not([disabled])')
    .filter({ hasText: "Return to Io" });

/**
 * Completes the visible delivery return flow when it has not already reached
 * Io's recognition beat. This deliberately drives buttons through Playwright,
 * rather than the game's test-only input hook.
 */
export async function deliverAndReturnToIo(page: Page): Promise<void> {
  if (await beat(page, "io-return-recognition").isVisible()) return;

  const delivered = beat(page, "packet-delivered");
  if (!(await delivered.isVisible())) {
    const deliver = page.locator(
      'button[data-choice-id="deliver-packet"]:not([disabled])',
    );
    await expect(deliver, "deliver packet button").toBeVisible();
    await deliver.click();
    await expect(
      delivered,
      "packet delivered beat after delivery",
    ).toBeVisible();
  }

  await returnToIoAfterDelivery(page);
}

/**
 * Call right after a spec has tapped `deliver-packet` itself. Reaches Io's
 * recognition beat however the runtime gets there: by its own advance, or by
 * the player tapping the visible "Return to Io" control.
 */
export async function returnToIoAfterDelivery(page: Page): Promise<void> {
  const recognition = beat(page, "io-return-recognition");
  const returnToIo = returnToIoControl(page);

  await expect(
    recognition.or(returnToIo),
    "Io recognition beat or the Return to Io control after delivery",
  ).toBeVisible({ timeout: 60_000 });
  if (!(await recognition.isVisible()) && (await returnToIo.isVisible())) {
    await returnToIo.click();
  }

  await expect(
    recognition,
    "Io recognition beat after delivery",
  ).toBeVisible({ timeout: 60_000 });
}
