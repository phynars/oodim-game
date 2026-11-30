import { expect, test } from "@playwright/test";
import { playSteps } from "./helpers/route";
import { episodeTwoJob, USED_ROUTES } from "./helpers/routes";

// #3128: one served spec walks every registered route at 390x844 with taps
// only and fails when a tap reveals an enabled control that is not wholly in
// view (the check lives once, in helpers/route.ts `revealedInView`). It calls
// playSteps, never playRoute, so it always PLAYS and never seeds, whatever
// the environment. A route added to USED_ROUTES is covered with no edit here.

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

// Keep the slot/player id short, as a real player's is: the page renders it,
// and a ~70-char id (the route name) wraps and pushes every control ~167 px
// lower, which reds this check for a reason no player meets.
USED_ROUTES.forEach((route, n) => {
  test(`route "${route.name}": every control a tap reveals is in view with no swipe`, async ({ page }) => {
    test.setTimeout(180_000);
    const id = `rv${n}-${Date.now().toString(36)}`;
    await playSteps(page, `/aftersign/?slot=${id}&player=${id}`, route.steps, { revealedInView: true });
  });
});

test("no-scroll replay reports the off-screen vigil control, not reset", async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    Element.prototype.scrollIntoView = () => {};
    window.scrollTo = () => {};
    window.scroll = () => {};
    window.scrollBy = () => {};
  });
  const id = `rv-no-scroll-${Date.now().toString(36)}`;
  let failure: Error | undefined;
  try {
    await playSteps(page, `/aftersign/?slot=${id}&player=${id}`, episodeTwoJob("blunt", "archive-decoy", "keep-official-record").steps, {
      revealedInView: true,
    });
  } catch (error) {
    failure = error as Error;
  }
  expect(failure?.message).toMatch(/lightVigilButton|spareVigilButton/);
  expect(failure?.message).not.toContain("resetButton");
});
