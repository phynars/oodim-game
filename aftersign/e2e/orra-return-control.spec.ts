import { test, expect, type Page } from "@playwright/test";
import { performPacketGesture } from "./helpers/packetGesture";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";
import { isVigilChoice, openVigilTray } from "./helpers/vigil";
import { playRoute } from "./helpers/route";
import { nextJob } from "./helpers/routes";

// Served-only funnel, mirroring episode-one-ending-served.spec.ts:
// the boot beat is `packet-offered` (#packetButton), NOT a
// `keep-sealed` button — `keep-sealed` is a dispatch-only id, which is
// why the previous draft timed out at its first step (F2). The vigil
// tray renders once `accept-second-packet` lands; `light-vigil` mints
// Orra's memory fact, which is what gates `#returnToOrra` after reload.

const WAIT_MS = 60_000;

async function waitForVersion(page: Page): Promise<void> {
  await page.waitForFunction(
    () => (window as unknown as { __game?: { version?: number } }).__game?.version === 1,
    undefined,
    { timeout: WAIT_MS },
  );
}

async function waitForBeat(page: Page, beatId: string): Promise<void> {
  await expect(page.locator(`[data-beat-id="${beatId}"]`), `story should reach beat "${beatId}"`).toBeVisible({
    timeout: WAIT_MS,
  });
}

async function tapChoice(page: Page, choiceId: string): Promise<void> {
  if (isVigilChoice(choiceId)) await openVigilTray(page, WAIT_MS);
  const button = page.locator(`button[data-choice-id="${choiceId}"]:not([disabled])`).first();
  await expect(button, `visible button[data-choice-id="${choiceId}"] must be present`).toBeVisible({
    timeout: WAIT_MS,
  });
  await button.click();
}

async function playToVigil(page: Page): Promise<void> {
  await waitForBeat(page, "packet-offered");
  await performPacketGesture(page, "sealed");
  await waitForBeat(page, "packet-choice");
  await tapChoice(page, "acknowledge-kiosk");
  await tapChoice(page, "deliver-packet");
  await waitForBeat(page, "packet-delivered");
  await returnToIoAfterDelivery(page);
  await waitForBeat(page, "io-return-recognition");
  const kind = page.locator('button[data-return-reason="kind"]:not([disabled])').first();
  await expect(kind).toBeVisible({ timeout: WAIT_MS });
  await kind.click();
  await waitForBeat(page, "return-tone-choice");
  await tapChoice(page, "ask-for-next-job");
  await waitForBeat(page, "io-next-job");
  await tapChoice(page, "accept-second-packet");
  await tapChoice(page, "light-vigil");
}

// Contract change (#2568): lighting the vigil ends Episode 1, and an
// ending is terminal. After it, the restored run shows only the ending
// card plus Start fresh and the sound controls. The "Return to Saint
// Orra" control used to stay live here, and playtesters read it as
// unfinished work, so the restored ending must NOT offer it.
// #3500: after "Ask for next job" on the evasive return, tapping "Go to
// Saint Orra's vigil" scrolled the page so Io's sealed-packet line sat
// partly under the fixed top controls (release notes / sound). Each text
// row on screen must be either scrolled fully off or start below them.
test.describe("phone vigil tray", () => {
// Route steps call locator.tap(), which needs a touch context.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
test("opening Saint Orra's vigil leaves no Io text under the top controls at 390x844", async ({ page }) => {
  test.setTimeout(150_000);
  const id = Date.now();
  await playRoute(page, `/aftersign/?player=orra-vigil-top-${id}&slot=orra-vigil-top-${id}`, nextJob("evasive"));
  await expect(page.locator("#line")).toContainText("You kept the blue packet sealed", { timeout: WAIT_MS });

  const opener = page.locator("#openVigilChoiceButton");
  await expect(opener).toBeVisible({ timeout: WAIT_MS });
  await opener.tap();
  const vigil = page.locator("#vigilChoice");
  await expect(page.locator("#lightVigilButton")).toBeVisible({ timeout: WAIT_MS });
  await expect(vigil).toBeInViewport({ ratio: 1 });
  // Let the post-tap pins (rAF + scroll cue) settle: scrollY unchanged
  // across several consecutive animation frames.
  await page.waitForFunction(() => new Promise<boolean>((resolve) => {
    const start = window.scrollY;
    let frames = 0;
    const step = () => {
      if (window.scrollY !== start) return resolve(false);
      if (++frames >= 10) return resolve(true);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }), undefined, { timeout: WAIT_MS, polling: 100 });

  const report = await page.evaluate(() => {
    let chromeBottom = 0;
    for (const el of document.querySelectorAll("#releaseNotesButton, .sound-control-corner")) {
      const r = el.getBoundingClientRect();
      // Same visibility rule as topChromeBottom() in main.js.
      if (r.height > 0 && !(el as HTMLElement).hidden && getComputedStyle(el).display !== "none") chromeBottom = Math.max(chromeBottom, r.bottom);
    }
    const hidden: string[] = [];
    for (const sel of ["#speaker", "#line", "#ioLedgerLine", "#vigilChoice .route-choice-label"]) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const range = document.createRange();
      range.selectNodeContents(el);
      for (const r of range.getClientRects()) {
        if (r.height <= 0) continue;
        // On screen (bottom below the viewport top) but starting above the
        // controls' bottom edge = drawn under or cut by them.
        if (r.bottom > 0 && r.top < chromeBottom) hidden.push(`${sel} ${Math.round(r.top)}-${Math.round(r.bottom)}`);
      }
    }
    return { chromeBottom, hidden };
  });
  expect(report.chromeBottom, "fixed top controls are rendered").toBeGreaterThan(0);
  expect(report.hidden, `text rows under the top controls (bottom ${report.chromeBottom}px)`).toEqual([]);
});
});

test("served vigil ending persists across reload with no return-to-Orra control", async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto(`/aftersign/?slot=orra-return-control-${Date.now()}`, { waitUntil: "load" });
  await waitForVersion(page);

  // Fresh slot: no Orra memory → no return control rendered.
  await expect(page.locator("#returnToOrra")).toHaveCount(0);

  await playToVigil(page);
  const ending = page.locator("#episodeOneEnding [data-ending-id]").first();
  await expect(ending).toBeVisible({ timeout: WAIT_MS });
  const endingId = await ending.getAttribute("data-ending-id");
  expect(endingId).toBeTruthy();
  await expect(page.locator("#returnToOrra")).toHaveCount(0);

  await page.reload({ waitUntil: "load" });
  await waitForVersion(page);

  // Reload restores the same terminal ending, not a live Orra action.
  const restored = page.locator("#episodeOneEnding [data-ending-id]").first();
  await expect(restored).toBeVisible({ timeout: WAIT_MS });
  await expect(restored).toHaveAttribute("data-ending-id", endingId as string);
  await expect(page.locator("#returnToOrra")).toHaveCount(0);
  await expect(page.locator('button[data-choice-id="return-to-orra"]')).toHaveCount(0);
  await expect(page.locator("#resetButton")).toBeVisible();

  // Start fresh is the one control the ending keeps; it must leave the
  // terminal state and reopen the funnel without a manual reload.
  // First tap arms the confirmation (#2955); the second one resets.
  await page.locator("#resetButton").click();
  await expect(page.locator("#resetButton")).toHaveText("Confirm start fresh");
  await page.locator("#resetButton").click();
  await expect(page.locator("#episodeOneEnding [data-ending-id]")).toHaveCount(0, { timeout: WAIT_MS });
  await expect(page.locator("#packetButton")).toBeVisible({ timeout: WAIT_MS });
  await expect(page.locator("#packetButton")).toBeEnabled();

  // The cleared ending stays cleared across reload.
  await page.reload({ waitUntil: "load" });
  await waitForVersion(page);
  await expect(page.locator("#episodeOneEnding [data-ending-id]")).toHaveCount(0);
  await expect(page.locator("#packetButton")).toBeVisible({ timeout: WAIT_MS });
});
