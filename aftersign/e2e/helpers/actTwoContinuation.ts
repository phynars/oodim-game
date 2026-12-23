import { expect, type Page } from "@playwright/test";

// Shared by the three act-i-end-card-act-ii-continuation*.playtest.spec.ts
// files. The suite was one 11-test file that took ~78 s per box call; it is
// split in three so a box call that runs one file stays near the
// box-test-median bar (#2346, #3458). Every test still plays its taps.
export const WAIT = 15_000;
// Each test plays ~20 s on the head. Keep the cap tight: the fail-to-pass gate
// runs these against main (where the Act II control does not exist) with
// --retries=1, and a 240 s cap per attempt overran that job's 25-minute limit.
export const TEST_TIMEOUT = 90_000;
// Plays to the Act II completion line ("content-complete") with real taps at
// 390x844, so served-reach records that line as rendered.
export const CONTINUE_TO_ACT_TWO = '[data-episode-two-next-step="act-two-continuation"]';
export const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

export async function expectVisibleInViewport(page: Page, locator: ReturnType<Page["locator"]>): Promise<void> {
  await expect(locator).toBeVisible({ timeout: WAIT });
  await expect(locator).toBeInViewport({ ratio: 1 });
}

export async function tapVisible(page: Page, control: ReturnType<Page["locator"]>): Promise<void> {
  await expectVisibleInViewport(page, control);
  await control.tap({ timeout: WAIT });
}

export async function tap(page: Page, selector: string): Promise<void> {
  await tapVisible(page, page.locator(selector));
}

const SAVE_PUT = /\/aftersign\/save\//;

export function trackPendingSaves(page: Page): () => number {
  let pending = 0;
  const isSavePut = (r: { method(): string; url(): string }) => r.method() === "PUT" && SAVE_PUT.test(r.url());
  page.on("request", (r) => { if (isSavePut(r)) pending += 1; });
  page.on("requestfinished", (r) => { if (isSavePut(r)) pending -= 1; });
  page.on("requestfailed", (r) => { if (isSavePut(r)) pending -= 1; });
  return () => pending;
}

export async function closeAfterSavesSettle(page: Page, pendingSaves: () => number): Promise<void> {
  await expect.poll(pendingSaves, { timeout: WAIT, message: "the first page's save PUTs should be answered before it closes" }).toBe(0);
  await page.close();
}
