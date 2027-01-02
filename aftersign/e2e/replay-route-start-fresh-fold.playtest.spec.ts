import { expect, test, type Page } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { actThreeChildChoice, redTagReturn } from "./helpers/routes";

// #3818 (seen before as #3738, #3680, #3561, #3546, #3476): a blind phone
// player at 390x844 played the replay route below. After a swipe up of 400px,
// the player found "Start fresh" (#resetButton) at y 843, cut off at the
// bottom edge. This spec checks the reset control at both swipe points in the
// report, each reached by a route from helpers/routes.ts:
//   1. after "Carry the name" (the report's swipe at step 22): redTagReturn
//      lands on the red-tag return with Carry the name offered, and
//   2. at the end of the reported route (after "Follow the Child"):
//      actThreeChildChoice lands on the Child's Follow / Decline choice.
// At each point, Start fresh must be fully on screen, or the page must have
// enough scroll room left to bring it fully into view.
const PHONE = { width: 390, height: 844 } as const;
const WAIT = 20_000;

const tapVisible = async (page: Page, selector: string) => {
  const control = page.locator(selector);
  await expect(control, `${selector} is offered`).toBeVisible({ timeout: WAIT });
  await control.tap();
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

const gameUrl = (tag: string) => {
  const id = `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `/aftersign/?player=${id}&slot=${id}`;
};

test.describe("AFTERSIGN replay route keeps Start fresh reachable on a phone (#3818)", () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });
  test.setTimeout(300_000);

  test("Start fresh is reachable after Carry the name and a 400px swipe", async ({ page }) => {
    await playRoute(page, gameUrl("replay-fold-name"), redTagReturn("kind"));
    await tapVisible(
      page,
      'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])',
    );
    await expect(page.locator("button[data-maud-name-choice]").first()).toBeVisible({ timeout: WAIT });
    await swipeUp(page, 400);
    await expectResetReachable(page, "after Carry the name + swipe 400");
  });

  test("Start fresh is reachable after Follow the Child and a 400px swipe", async ({ page }) => {
    await playRoute(
      page,
      gameUrl("replay-fold-child"),
      actThreeChildChoice("blunt", "archive-decoy", "keep-official-record", "take", "read-name"),
    );
    await tapVisible(page, 'button[data-act-three-child-choice="follow"]:not([disabled])');
    await expect(page.locator('[data-act-three-child-response="follow"]')).toBeVisible({ timeout: WAIT });
    // pacing: the reported player waited 2500ms on this beat before swiping.
    await page.waitForTimeout(2500);
    await swipeUp(page, 400);
    await expectResetReachable(page, "after Follow the Child + swipe 400");
  });
});
