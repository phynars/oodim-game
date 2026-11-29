import { expect, type Page } from "@playwright/test";

// #3147: a delivery no longer auto-advances. `packet-delivered` holds the
// visible "Return to Io" control until the player taps it, and only that tap
// moves the story to `io-return-recognition`.
//
// A spec that waits for `io-return-recognition` right after delivering calls
// this first. It waits until the page shows either beat. At
// `packet-delivered` it taps "Return to Io" the way a phone player does. At
// `io-return-recognition` (a reload restores a delivered save there) it does
// nothing. On any other beat it returns and lets the caller's own wait fail
// with its own message.
const WAIT_MS = 15_000;

export async function tapReturnToIoIfDelivered(page: Page, beat: string): Promise<void> {
  if (beat !== "io-return-recognition") return;
  const delivered = page.locator('[data-beat-id="packet-delivered"]');
  const recognition = page.locator('[data-beat-id="io-return-recognition"]');
  try {
    await expect(delivered.or(recognition).first()).toBeVisible({ timeout: WAIT_MS });
  } catch {
    return;
  }
  if (!(await delivered.isVisible())) return;
  const control = page.locator('button[data-choice-id="return-to-io"]:not([disabled])').first();
  await expect(control, "Return to Io is visible at packet-delivered").toBeVisible({ timeout: WAIT_MS });
  // A touch context taps; a desktop-pointer spec (no hasTouch) clicks.
  const hasTouch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  if (hasTouch) await control.tap();
  else await control.click();
}
