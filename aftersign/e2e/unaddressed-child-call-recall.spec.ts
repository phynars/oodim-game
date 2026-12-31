import { expect, test, type Browser, type Page } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { episodeTwoJob } from "./helpers/routes";
import { recordSaveRequests, waitForLandedClear } from "./helpers/saveRequests";

const PHONE_VIEWPORT = { width: 390, height: 844 } as const;
const WAIT_MS = 15_000;
const ACT_TWO_TAKE = '[data-act-two-opening-id="episode-two-act-two-take-opening"]';
test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

async function tap(page: Page, selector: string) {
  const control = page.locator(selector);
  await expect(control).toBeVisible({ timeout: WAIT_MS });
  await control.tap();
}

async function reachCall(page: Page, slot: string, player: string) {
  await playRoute(page, `/aftersign/?slot=${slot}&player=${player}`, episodeTwoJob("kind", "remembered-name", "keep-official-record"));
  await tap(page, 'button[data-niko-shortcut-choice="take"]');
  await tap(page, '[data-episode-two-next-step="act-two-continuation"]');
  await expect(page.locator(ACT_TWO_TAKE)).toBeVisible({ timeout: WAIT_MS });
}

async function finishCall(page: Page, answer: "follow" | "decline") {
  await tap(page, `button[data-unaddressed-child-call-answer="${answer}"]`);
  await tap(page, 'button[data-unaddressed-child-answer="i-dont-know"]');
  return page.locator('[data-act-two-end-card="true"]');
}

async function fresh(browser: Browser, slot: string, player: string) {
  const context = await browser.newContext({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(`/aftersign/?slot=${slot}&player=${player}`, { waitUntil: "load" });
  return { context, page };
}

const ids = (tag: string) => ({ slot: `child-call-${tag}-${Date.now().toString(36)}`, player: `e2e-${Math.random().toString(36).slice(2, 10)}` });

test.describe("Unaddressed Child call recall (#3668)", () => {
  test("shows visible Follow and Decline controls for the Unaddressed Child call at 390x844", async ({ page }) => {
    test.setTimeout(240_000);
    const { slot, player } = ids("controls");
    await reachCall(page, slot, player);
    await expect(page.locator('button[data-unaddressed-child-call-answer="follow"]')).toHaveText("Follow");
    await expect(page.locator('button[data-unaddressed-child-call-answer="decline"]')).toHaveText("Decline");
  });

  test("persists each visibly tapped Unaddressed Child call answer separately from first-door and delivery facts", async ({ page, browser }) => {
    test.setTimeout(360_000);
    for (const [answer, label] of [["follow", "Follow"], ["decline", "Decline"]] as const) {
      const { slot, player } = ids(answer);
      await reachCall(page, slot, player);
      const card = await finishCall(page, answer);
      await expect(card).toContainText("Shortcut answer: take.", { timeout: WAIT_MS });
      await expect(card).toContainText(`Unaddressed Child call: ${label}.`);
      await expect(async () => {
        const { context, page: restored } = await fresh(browser, slot, player);
        try {
          await expect(restored.locator('[data-act-two-end-card="true"]')).toContainText(`Unaddressed Child call: ${label}.`, { timeout: WAIT_MS });
        } finally { await context.close(); }
      }).toPass({ timeout: 90_000, intervals: [1_000, 2_000, 5_000] });
    }
  });

  test("recalls stored first-door, call-answer, and delivery facts on the Episode 2 end card", async ({ page }) => {
    test.setTimeout(240_000);
    const { slot, player } = ids("recall");
    await reachCall(page, slot, player);
    const card = await finishCall(page, "follow");
    await expect(card).toContainText("Shortcut answer: take.", { timeout: WAIT_MS });
    await expect(card).toContainText("Your answer: I don't know.");
    await expect(card).toContainText("Unaddressed Child call: Follow.");
    await expect(card).toContainText("Episode 1 blue packet outcome: sealed.");
  });

  test("restores the recorded Unaddressed Child call answer on the Episode 2 end card in a fresh browser context", async ({ page, browser }) => {
    test.setTimeout(300_000);
    const { slot, player } = ids("restore");
    await reachCall(page, slot, player);
    await finishCall(page, "decline");
    await expect(async () => {
      const { context, page: restored } = await fresh(browser, slot, player);
      try {
        await expect(restored.locator('[data-act-two-end-card="true"]')).toContainText("Unaddressed Child call: Decline.", { timeout: WAIT_MS });
      } finally { await context.close(); }
    }).toPass({ timeout: 90_000, intervals: [1_000, 2_000, 5_000] });
  });

  test("Start fresh clears the recorded call answer so a replayed run can answer again (PR #3699 F1)", async ({ page }) => {
    test.setTimeout(480_000);
    const { slot, player } = ids("fresh");
    const saves = recordSaveRequests(page);
    await reachCall(page, slot, player);
    const card = await finishCall(page, "follow");
    await expect(card).toContainText("Unaddressed Child call: Follow.", { timeout: WAIT_MS });

    const clearsBefore = saves.landedClears;
    await tap(page, "#resetButton");
    await expect(page.locator("#resetButton")).toHaveText("Confirm start fresh");
    await tap(page, "#resetButton");
    await waitForLandedClear(page, saves, clearsBefore);
    await expect(page.locator('[data-act-two-end-card="true"]')).toHaveCount(0, { timeout: WAIT_MS });
    const stale = await page.evaluate(
      () => (window as unknown as { __game?: { story?: { unaddressedChildCallAnswer?: unknown } } })
        .__game?.story?.unaddressedChildCallAnswer,
    );
    expect(stale ?? null, "Start fresh must clear unaddressedChildCallAnswer").toBeNull();

    await page.goto(`/aftersign/?slot=${slot}&player=${player}`, { waitUntil: "load" });
    await reachCall(page, slot, player);
    const replayed = await finishCall(page, "decline");
    await expect(replayed).toContainText("Unaddressed Child call: Decline.", { timeout: WAIT_MS });
    await expect(replayed).not.toContainText("Unaddressed Child call: Follow.");
  });

  test("does not invent a call answer, motive, or delivery outcome when a recalled fact is absent", async ({ page }) => {
    test.setTimeout(240_000);
    const { slot, player } = ids("absent");
    await reachCall(page, slot, player);
    await tap(page, 'button[data-unaddressed-child-answer="i-dont-know"]');
    const card = page.locator('[data-act-two-end-card="true"]');
    await expect(card).toBeVisible({ timeout: WAIT_MS });
    await expect(card).toContainText("Your answer: I don't know.");
    await expect(card).toContainText("Episode 1 blue packet outcome: sealed.");
    await expect(card).not.toContainText("Unaddressed Child call:");
    await expect(card).not.toContainText(/because|so that|therefore/i);
  });
});
