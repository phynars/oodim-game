import { expect, test } from "@playwright/test";
import { playSteps } from "./helpers/route";
import { episodeTwoJob, USED_ROUTES } from "./helpers/routes";

// #3128/#3371: one served spec walks every registered route at 390x844 with
// taps only and fails when a tap reveals an enabled control or text-bearing
// non-button panel element that is not wholly in view. Each route has its own
// title (`route "<name>"`), so `-g <name>` runs one route. It calls playSteps,
// never playRoute, so it always PLAYS and never seeds, whatever the
// environment. A route added to USED_ROUTES is covered with no edit here.

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

// Keep the slot/player id short, as a real player's is: the page renders it,
// and a ~70-char id (the route name) wraps and pushes every control ~167 px
// lower, which reds this check for a reason no player meets.
//
// #3458 (box-test-median #2346): many routes are strict prefixes of a longer
// one (packetChoice ⊂ nextJob ⊂ … ⊂ actTwoEnd). runSteps checks reveals
// before EVERY tap and at the end, with the same seen-set rules, so replaying
// a prefix route repeats taps and checks its longer route already makes on a
// fresh slot. Only the longest routes are played; each one's title also
// names the prefix routes it covers, so `-g <name>` still finds any route.
const stepsKey = (steps: unknown[]): string[] => steps.map((s) => JSON.stringify(s));
const isStrictPrefix = (a: string[], b: string[]): boolean => a.length < b.length && a.every((s, i) => s === b[i]);
const keyed = USED_ROUTES.map((route) => ({ route, key: stepsKey(route.steps) }));
const PLAYED = keyed
  .filter(({ key }) => !keyed.some((other) => isStrictPrefix(key, other.key)))
  .map(({ route, key }) => ({
    route,
    covers: keyed.filter((other) => other.route !== route && (isStrictPrefix(other.key, key) || other.key.join() === key.join()))
      .map((other) => other.route.name),
  }))
  // Identical step lists keep one test (the first listed).
  .filter(({ route }, i, all) => all.findIndex((p) => stepsKey(p.route.steps).join() === stepsKey(route.steps).join()) === i);

test("every USED_ROUTES route is played or covered by a longer played route", () => {
  const covered = new Set(PLAYED.flatMap(({ route, covers }) => [route.name, ...covers]));
  expect(USED_ROUTES.map((r) => r.name).filter((name) => !covered.has(name))).toEqual([]);
});

PLAYED.forEach(({ route, covers }, n) => {
  const also = covers.length ? ` (also covers ${covers.map((c) => `"${c}"`).join(", ")})` : "";
  test(`route "${route.name}"${also}: every element a tap reveals is in view with no swipe`, async ({ page }) => {
    test.setTimeout(180_000);
    const id = `rv${n}-${Date.now().toString(36)}`;
    await playSteps(page, `/aftersign/?slot=${id}&player=${id}`, route.steps, { revealedInView: true, revealedElementsInView: true });
  });
});

// #3157, deterministic: a control that already rendered below the fold when a
// tap's snapshot was taken used to count as "seen" and was never checked.
// The served replay hits that only on a timing race, so this pins it on a
// fixture page: `late` is off screen at the first tap and stays there, `pinned`
// is in view at the first tap and only later pushed off screen (like reset).
const FIXTURE_HTML = `<!doctype html><html><head><meta name="viewport" content="width=device-width"></head>
<body style="margin:0">
<button id="a" onclick="document.getElementById('b').hidden=false;document.getElementById('grow').style.height='1200px'">a</button>
<button id="b" hidden>b</button>
<div id="grow" style="height:0"></div>
<button id="pinned">pinned</button>
<div id="spacer" style="height:1200px"></div>
<button id="late">late</button>
</body></html>`;

test("a control off screen at the previous tap's snapshot is still checked (#3157)", async ({ page }) => {
  await page.route("**/rv-3157-fixture", (r) => r.fulfill({ status: 200, contentType: "text/html", body: FIXTURE_HTML }));
  let failure: Error | undefined;
  try {
    await playSteps(page, "/rv-3157-fixture", [{ tap: "#a" }, { tap: "#b" }], { revealedInView: true });
  } catch (error) {
    failure = error as Error;
  }
  expect(failure, "the off-screen control must fail the reveal-in-view check").toBeDefined();
  expect(failure?.message).toContain("id=late");
  expect(failure?.message).not.toContain("id=pinned");
});

test("no-scroll replay reports the off-screen vigil control, not reset", async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    Element.prototype.scrollIntoView = () => {};
    window.scrollTo = () => {};
    window.scroll = () => {};
    window.scrollBy = () => {};
    // #3561 compacts Io's stacked remarks on phones, so this route now fits
    // every phone height where the first packet button still fits (sweep in
    // the box: no failure from 780 down to 724, #packetButton fails at <=723).
    // This test checks the CHECKER, not the layout, so it restores the
    // pre-#3561 line metrics to keep a real story control below the fold.
    document.addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent =
        "#line:has(> .io-remark + .io-remark){font-size:clamp(17px,3.6vw,24px)!important;line-height:1.32!important}" +
        "#line > .io-remark + .io-remark{margin-top:0.4em!important}";
      document.head.appendChild(style);
    });
  });
  // #3334: Carry the name now retires Io's row above Maud, so at 844 px the
  // whole replay fits with no scroll and nothing is left to catch. A shorter
  // phone (780 px) keeps a real control below the fold: the vigil opener
  // lands at ~785..823 there, while earlier beats still fit (at <=740 px the
  // packet button itself is already off screen).
  await page.setViewportSize({ width: 390, height: 780 });
  const id = `rv-no-scroll-${Date.now().toString(36)}`;
  let failure: Error | undefined;
  try {
    await playSteps(page, `/aftersign/?slot=${id}&player=${id}`, episodeTwoJob("blunt", "archive-decoy", "keep-official-record").steps, {
      revealedInView: true,
    });
  } catch (error) {
    failure = error as Error;
  }
  // With scrolling disabled the replay must fail on a real story control that
  // a tap revealed below the fold (which one depends on how tall the earlier
  // copy renders: the vigil opener, or Niko's shortcut answers once #3306
  // dropped the next-job disclosure line), never on the persistent reset.
  expect(failure, "a no-scroll replay must fail the reveal-in-view check").toBeDefined();
  expect(failure?.message).toMatch(/openVigilChoiceButton|data-niko-shortcut-choice=/);
  expect(failure?.message).not.toContain("resetButton");
  // #3265: the collapsed tray's buttons are hidden; only its opener can be revealed.
  expect(failure?.message).not.toMatch(/lightVigilButton|spareVigilButton/);
});
