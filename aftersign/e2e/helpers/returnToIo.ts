import { expect, type Page } from "@playwright/test";

const beat = (page: Page, id: string) => page.locator(`[data-beat-id="${id}"]`);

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
    await deliver.tap();
    await expect(
      delivered,
      "packet delivered beat after delivery",
    ).toBeVisible();
  }

  if (!(await delivered.isVisible())) return;

  const returnToIo = page.locator(
    'button[data-choice-id="return-to-io"]:not([disabled])',
  );
  if (await returnToIo.isVisible()) await returnToIo.tap();
}
