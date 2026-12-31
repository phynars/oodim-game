import { expect, test, type Browser, type Page } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { episodeTwoJob } from "./helpers/routes";

const PHONE_VIEWPORT = { width: 390, height: 844 } as const;
const WAIT_MS = 15_000;
const ANSWERS = [["i-dont-know", "I don't know."], ["i-know-where-to-begin", "I know where to begin."]] as const;
// #3067: the Unaddressed Child asks on the Act II card (after Continue to Act II),
// not on the Act I ending card. The confident control's text is branch-specific.
const TAKE_BUTTON_TEXT: Record<string, string> = {
  "i-dont-know": "I don't know.",
  "i-know-where-to-begin": "I know where to begin by the quiet door.",
};
const ACT_TWO_TAKE = '[data-act-two-opening-id="episode-two-act-two-take-opening"]';
const ACT_TWO_REFUSE = '[data-act-two-opening-id="episode-two-act-two-refuse-opening"]';
test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

async function tap(page: Page, selector: string) {
  const control = page.locator(selector);
  await expect(control).toBeVisible({ timeout: WAIT_MS });
  await control.tap();
}

// Episode 1 (kind return, remembered name, official record) to the accepted
// Episode 2 job: played in CI and on the served replay, seeded in the box.
async function reachChild(page: Page, slot: string, player: string) {
  await playRoute(page, `/aftersign/?slot=${slot}&player=${player}`, episodeTwoJob("kind", "remembered-name", "keep-official-record"));
}

async function chooseNikoTakeAndContinue(page: Page) {
  await chooseNikoShortcutAndContinue(page, "take", ACT_TWO_TAKE);
}

async function chooseNikoShortcutAndContinue(page: Page, answer: "take" | "refuse", opening: string) {
  await tap(page, `button[data-niko-shortcut-choice="${answer}"]`);
  await expect(page.locator('[data-ending-id="episode-two-act-one"]')).toBeVisible({ timeout: WAIT_MS });
  await tap(page, '[data-episode-two-next-step="act-two-continuation"]');
  await expect(page.locator(opening)).toBeVisible({ timeout: WAIT_MS });
}

async function fresh(browser: Browser, slot: string, player: string) {
  const context = await browser.newContext({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(`/aftersign/?slot=${slot}&player=${player}`, { waitUntil: "load" });
  return { context, page };
}
const ids = (tag: string) => ({ slot: `child-${tag}-${Date.now().toString(36)}`, player: `e2e-${Math.random().toString(36).slice(2, 10)}` });

test.describe("Unaddressed Child answer (#3055, moved to Act II by #3067)", () => {
  test("shows both Unaddressed Child answers as tappable visible controls on the Act II card at 390x844", async ({ page }) => {
    test.setTimeout(240_000);
    const { slot, player } = ids("controls");
    await reachChild(page, slot, player);
    await expect(page.locator('button[data-unaddressed-child-answer]')).toHaveCount(0);
    await chooseNikoTakeAndContinue(page);
    for (const [id] of ANSWERS) {
      const answer = page.locator(`${ACT_TWO_TAKE} button[data-unaddressed-child-answer="${id}"]`);
      await expect(answer).toBeVisible({ timeout: WAIT_MS });
      await expect(answer).toHaveText(TAKE_BUTTON_TEXT[id]);
    }
  });

  test("acknowledges a Follow tap before the Child answer and names the Episode 1 blue packet outcome", async ({ page }) => {
    test.setTimeout(240_000);
    const { slot, player } = ids("follow-acknowledgement");
    await reachChild(page, slot, player);
    await chooseNikoTakeAndContinue(page);
    const follow = page.locator('button[data-unaddressed-child-call-answer="follow"]');
    await follow.tap();
    await expect(page.locator('[data-unaddressed-child-call-response="true"]'))
      .toHaveText("You said you would follow.", { timeout: 300 });
    await expect(follow).toBeDisabled();
    await expect(follow).toHaveAttribute("aria-pressed", "true");
    await tap(page, 'button[data-unaddressed-child-answer="i-dont-know"]');
    await expect(page.locator('[data-act-two-end-card="true"]'))
      .toContainText("Episode 1 blue packet outcome: sealed", { timeout: WAIT_MS });
  });

  test("acknowledges a Decline tap and marks its choice selected", async ({ page }) => {
    test.setTimeout(240_000);
    const { slot, player } = ids("decline-acknowledgement");
    await reachChild(page, slot, player);
    await chooseNikoTakeAndContinue(page);
    const decline = page.locator('button[data-unaddressed-child-call-answer="decline"]');
    await decline.tap();
    await expect(page.locator('[data-unaddressed-child-call-response="true"]'))
      .toHaveText("You said you would decline.", { timeout: 300 });
    await expect(decline).toBeDisabled();
    await expect(decline).toHaveAttribute("aria-pressed", "true");
  });

  test("persists each tapped Unaddressed Child answer in the authoritative slot save", async ({ page, browser }) => {
    test.setTimeout(300_000);
    for (const [id] of ANSWERS) {
      // #3734: the end card quotes the tapped button label verbatim.
      const label = TAKE_BUTTON_TEXT[id];
      const { slot, player } = ids(id);
      await reachChild(page, slot, player);
      await chooseNikoTakeAndContinue(page);
      await tap(page, `button[data-unaddressed-child-answer="${id}"]`);
      await expect(page.locator('[data-act-two-end-card="true"]')).toContainText(label, { timeout: WAIT_MS });
      await expect(async () => {
        const { context, page: restored } = await fresh(browser, slot, player);
        try {
          await expect(restored.locator('[data-act-two-end-card="true"]')).toContainText(`Your answer: ${label}`, { timeout: WAIT_MS });
        } finally { await context.close(); }
      }).toPass({ timeout: 90_000, intervals: [1_000, 2_000, 5_000] });
    }
  });

  test("names the selected Unaddressed Child answer on the Act II end card", async ({ page }) => {
    test.setTimeout(240_000);
    const { slot, player } = ids("ending");
    await reachChild(page, slot, player);
    await chooseNikoTakeAndContinue(page);
    await tap(page, 'button[data-unaddressed-child-answer="i-dont-know"]');
    const card = page.locator('[data-act-two-end-card="true"]');
    await expect(card).toBeVisible({ timeout: WAIT_MS });
    await expect(card).toContainText("Shortcut answer: take");
    await expect(card).toContainText("Where do you begin?");
    await expect(card).toContainText("Your answer: I don't know.");
    await expect(page.locator('[data-act-two-completion-title="true"]'))
      .toHaveText("End of Episode 2, Act II", { timeout: WAIT_MS });
    await expect(page.locator('[data-act-two-continuation="content-complete"]'))
      .toHaveText("Episode 2, Act II is complete.", { timeout: WAIT_MS });
    const replay = page.locator('[data-act-two-continuation="replay-act-two"]');
    await expect(replay).toBeVisible({ timeout: WAIT_MS });
    await expect(replay).toHaveText("Replay Act II choices");
    await replay.tap();
    await expect(page.locator('button[data-unaddressed-child-answer]')).toHaveCount(2);
  });

  test("restores the selected Unaddressed Child answer on the Act II end card in a fresh browser context", async ({ page, browser }) => {
    test.setTimeout(300_000);
    const { slot, player } = ids("restore");
    await reachChild(page, slot, player);
    await chooseNikoTakeAndContinue(page);
    await tap(page, 'button[data-unaddressed-child-answer="i-know-where-to-begin"]');
    await expect(async () => {
      const { context, page: restored } = await fresh(browser, slot, player);
      try {
        const card = restored.locator('[data-act-two-end-card="true"]');
        await expect(card).toBeVisible({ timeout: WAIT_MS });
        await expect(card).toContainText("Your answer: I know where to begin by the quiet door.");
      } finally { await context.close(); }
    }).toPass({ timeout: 90_000, intervals: [1_000, 2_000, 5_000] });
  });

  test("recalls the refuse-branch confident answer on the Act II end card and after fresh-context restore", async ({ page, browser }) => {
    test.setTimeout(300_000);
    const { slot, player } = ids("refuse-confident");
    await reachChild(page, slot, player);
    await chooseNikoShortcutAndContinue(page, "refuse", ACT_TWO_REFUSE);
    const answer = page.locator(`${ACT_TWO_REFUSE} button[data-unaddressed-child-answer="i-know-where-to-begin"]`);
    await expect(answer).toHaveText("I know where to begin the long way.");
    await tap(page, `${ACT_TWO_REFUSE} button[data-unaddressed-child-answer="i-know-where-to-begin"]`);
    const expected = ["Shortcut answer: refuse", "Where do you begin?", "Your answer: I know where to begin the long way."];
    const card = page.locator('[data-act-two-end-card="true"]');
    await expect(card).toBeVisible({ timeout: WAIT_MS });
    for (const text of expected) await expect(card).toContainText(text);
    await expect(async () => {
      const { context, page: restored } = await fresh(browser, slot, player);
      try {
        const restoredCard = restored.locator('[data-act-two-end-card="true"]');
        await expect(restoredCard).toBeVisible({ timeout: WAIT_MS });
        for (const text of expected) await expect(restoredCard).toContainText(text);
      } finally { await context.close(); }
    }).toPass({ timeout: 90_000, intervals: [1_000, 2_000, 5_000] });
  });
});
