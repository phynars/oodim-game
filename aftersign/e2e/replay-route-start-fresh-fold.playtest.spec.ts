import { expect, test, type Page } from "@playwright/test";

// #3818 (seen before as #3738, #3680, #3561, #3546, #3476): a blind phone
// player at 390x844 played the replay route below. After a swipe up of 400px,
// the player found "Start fresh" (#resetButton) at y 843, cut off at the
// bottom edge. This spec plays the player's own taps, with no recorded state,
// and checks the reset control at both swipe points in the report:
//   1. after "Carry the name" (the report's swipe at step 22), and
//   2. at the end of the reported route (after "Follow the Child").
// At each point, Start fresh must be fully on screen, or the page must have
// enough scroll room left to bring it fully into view.
const PHONE = { width: 390, height: 844 } as const;

const EPISODE_ONE = [
  "Take the safe job",
  "Safe delivery",
  "Blue packet",
  "Deliver packet",
  "Return to Io",
  "Kind return",
  "Ask for next job",
  "Ask what changed",
  "View next jobs",
  "Night transfer",
  "Deliver night transfer",
  "Return to Io",
  "Blunt return",
  "Ask for next job",
  "Take the second packet",
  "Red tag",
  "Deliver red tag",
  "Return to Io",
  "Carry the name",
] as const;

const TO_FOLLOW_THE_CHILD = [
  "Mara Vell",
  "Go to the Unlit Door",
  "Keep the official record",
  "Begin Episode 2",
  "Accept The Ledger Run",
  "Take the shortcut",
  "Continue to Act II",
  "Follow",
  "I know where to begin",
  "Enter the first door",
  "Step through the first door",
  "Read the name",
  "Carry the letter",
  "Hand the clerk",
  "Follow the Child",
] as const;

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Labels as the player read them ("Safe delivery · low risk", "Blue packet —
// Tap to keep the seal…"): match the start of the visible, enabled label.
const tapText = async (page: Page, name: string) => {
  const button = page
    .locator("button:visible:not([disabled])", {
      hasText: new RegExp(`^\\s*${escapeRegExp(name)}`, "i"),
    })
    .first();
  await expect(button, `"${name}" is offered`).toBeVisible({ timeout: 20_000 });
  await button.tap();
};

const swipeUp = async (page: Page, px: number) => {
  const before = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, px);
  // Quiesce on scroll state: the page has moved (or cannot move further)
  // and scrollY is stable across two animation frames.
  await page.waitForFunction(
    (start) =>
      new Promise<boolean>((resolve) => {
        const doc = document.scrollingElement ?? document.documentElement;
        const atEnd = doc.scrollTop + doc.clientHeight >= doc.scrollHeight - 1;
        const y = window.scrollY;
        requestAnimationFrame(() =>
          requestAnimationFrame(() => resolve(window.scrollY === y && (y !== start || atEnd))),
        );
      }),
    before,
  );
};

const expectResetReachable = async (page: Page, moment: string) => {
  const reset = page.locator("#resetButton");
  await expect(reset, `${moment}: Start fresh is rendered`).toBeVisible();
  const s = await reset.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const doc = document.scrollingElement ?? document.documentElement;
    return {
      top: r.top,
      bottom: r.bottom,
      innerHeight: window.innerHeight,
      scrollRoom: doc.scrollHeight - doc.clientHeight - doc.scrollTop,
    };
  });
  const fullyOnScreen = s.top >= 0 && s.bottom <= s.innerHeight;
  const scrollableIntoView = s.bottom - s.innerHeight <= s.scrollRoom;
  expect(
    fullyOnScreen || scrollableIntoView,
    `${moment}: Start fresh ${s.top}..${s.bottom} vs viewport ${s.innerHeight}, scroll room ${s.scrollRoom}`,
  ).toBe(true);

  if (!fullyOnScreen) {
    // Scrollable into view: another swipe must actually bring it in whole.
    await swipeUp(page, 800);
    const bottom = await reset.evaluate((el) => el.getBoundingClientRect().bottom);
    expect(bottom, `${moment}: Start fresh bottom after a further swipe`).toBeLessThanOrEqual(PHONE.height);
  }
};

test.describe("AFTERSIGN replay route keeps Start fresh reachable on a phone (#3818)", () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });
  test.setTimeout(300_000);

  test("Start fresh is reachable after each reported swipe", async ({ page }) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await page.goto(`/aftersign/?player=replay-fold-${id}&slot=replay-fold-${id}`);

    for (const name of EPISODE_ONE) await tapText(page, name);
    await swipeUp(page, 400);
    await expectResetReachable(page, "after Carry the name + swipe 400");

    for (const name of TO_FOLLOW_THE_CHILD) await tapText(page, name);
    // pacing: the reported player waited 2500ms on this beat before swiping.
    await page.waitForTimeout(2500);
    await swipeUp(page, 400);
    await expectResetReachable(page, "after Follow the Child + swipe 400");
  });
});
