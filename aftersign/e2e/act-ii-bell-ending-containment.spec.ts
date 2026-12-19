import { expect, test, type Page } from "@playwright/test";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

// Served gameplay coverage; `aftersign/playwright.config.ts` runs this file
// against the Worker-backed page and `check:served` recognizes the marker.
// @served
// #3161: this spec visibly selects a Bell Archive name then opens and decides
// the Unlit Door, proving the committed name scene is replaced.
const PHONE = { width: 390, height: 844 } as const;
const WAIT_MS = 15_000;
type Ending = { choice: "remembered-name" | "archive-decoy"; id: string };
const endings: Ending[] = [
  { choice: "remembered-name", id: "maud-bell-archive-lit" },
  { choice: "archive-decoy", id: "maud-bell-archive-dark" },
];
const unique = (tag: string) => `${tag}-${Date.now()}-${Math.random().toString(36).slice(2)}`;

async function tap(page: Page, selector: string) {
  const target = page.locator(selector).first();
  await expect(target).toBeVisible({ timeout: WAIT_MS });
  await target.tap();
}

async function reachBellArchiveChoice(page: Page) {
  await tap(page, '#offeredJobs button[data-offered-job-id="job-safe-delivery"]');
  await tap(page, "#packetButton");
  await tap(page, 'button[data-choice-id="acknowledge-kiosk"]');
  await tap(page, 'button[data-choice-id="deliver-packet"]');
  await returnToIoAfterDelivery(page);
  await tap(page, 'button[data-return-reason="blunt"]');
  await tap(page, 'button[data-choice-id="ask-for-next-job"]');
  await tap(page, 'button[data-choice-id="accept-second-packet"]');
  await tap(page, 'button[data-choice-id="deliver-packet"]');
  await tap(page, '#offeredJobs button[data-offered-job-id="job-night-transfer"]');
  await tap(page, "#packetButton");
  await tap(page, 'button[data-choice-id="acknowledge-kiosk"]');
  await tap(page, 'button[data-choice-id="deliver-packet"]');
  await returnToIoAfterDelivery(page);
  await tap(page, 'button[data-orra-payback-action="carry-name-to-bell-archive"]');
}

async function endingByVisibleTaps(page: Page, ending: Ending) {
  await reachBellArchiveChoice(page);
  await tap(page, `button[data-maud-name-choice="${ending.choice}"]`);
  const card = page.locator(`[data-ending-id="${ending.id}"]`);
  await expect(card).toBeVisible({ timeout: WAIT_MS });
  return card;
}

test.describe("Act II bell ending containment (#2870)", () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

  test("shows each Act II bell ending through its final line at 390x844 without a swipe", async ({ page }) => {
    test.setTimeout(240_000);
    for (const ending of endings) {
      await page.goto(`/aftersign/?slot=${unique("bell")}&player=${unique("player")}`, { waitUntil: "load" });
      const card = await endingByVisibleTaps(page, ending);
      const finalLine = card.locator(".episode-one-ending__light");
      await expect(finalLine).toBeVisible();
      // PR #2942 F2: the same panel-clip contract as the Episode 2 spec —
      // no inner scrollport between the line and `.panel`, inside the
      // panel and viewport, and not covered at its centre.
      await expect.poll(async () => finalLine.evaluate((node) => {
        const panel = node.closest(".panel");
        if (!panel) return false;
        for (let ancestor = node.parentElement; ancestor && ancestor !== panel; ancestor = ancestor.parentElement) {
          if (["auto", "scroll", "hidden", "clip"].includes(getComputedStyle(ancestor).overflowY)) return false;
        }
        const rect = node.getBoundingClientRect();
        const panelRect = panel.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        return rect.top >= 0
          && rect.bottom <= window.innerHeight
          && rect.top >= panelRect.top
          && rect.bottom <= panelRect.bottom
          && Boolean(hit && (hit === node || node.contains(hit)));
      }), { timeout: WAIT_MS }).toBe(true);
    }
  });

  test("keeps the Unlit Door unopened and retryable when its authoritative save rejects", async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto(`/aftersign/?slot=${unique("bell-door-retry")}&player=${unique("player")}`, { waitUntil: "load" });
    await endingByVisibleTaps(page, endings[1]);

    const door = page.locator('button[data-choice-id="open-unlit-door"]');
    const saveRoute = "**/aftersign/save/**";
    await page.route(saveRoute, async (route) => {
      if (route.request().method() === "PUT") await route.abort("failed");
      else await route.continue();
    });
    await tap(page, 'button[data-choice-id="open-unlit-door"]');

    // Main previously published the optimistic flag and door choices despite
    // the rejected PUT; this stays red on that behavior.
    await expect(door).toBeVisible({ timeout: WAIT_MS });
    await expect(door).toBeEnabled();
    await expect(page.locator('button[data-choice-id="hang-new-sign"]')).toHaveCount(0);
    await expect.poll(() => page.evaluate(
      () => (window as unknown as { __game?: { story?: { maudBellArchiveDoorOpen?: unknown } } })
        .__game?.story?.maudBellArchiveDoorOpen,
    )).toBe(false);
    await page.unroute(saveRoute);

    await tap(page, 'button[data-choice-id="open-unlit-door"]');
    await expect(page.locator('button[data-choice-id="hang-new-sign"]')).toBeVisible({ timeout: WAIT_MS });
  });

  test("replaces the saved name scene before opening the Unlit Door", async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto(`/aftersign/?slot=${unique("bell-name-scene")}&player=${unique("player")}`, { waitUntil: "load" });
    const card = await endingByVisibleTaps(page, endings[1]);

    await expect(page.locator("button[data-maud-name-choice]")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Saving name…" })).toHaveCount(0);
    await tap(page, 'button[data-choice-id="open-unlit-door"]');
    await tap(page, 'button[data-choice-id="hang-new-sign"]');
    await expect(card).toContainText("You chose: Hang a new sign.");
    await expect(page.locator("button[data-maud-name-choice]")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Saving name…" })).toHaveCount(0);
  });

  test("removes reused return-tone controls when Bell Archive takes over", async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto(`/aftersign/?slot=${unique("bell-stale")}&player=${unique("player")}`, { waitUntil: "load" });
    await reachBellArchiveChoice(page);

    for (const selector of [
      "#packetButton",
      "#deliverButton",
      "#acknowledgeRouteButton",
      "#skipRouteButton",
    ]) {
      await expect(page.locator(selector)).toBeHidden();
    }

    await tap(page, `button[data-maud-name-choice="${endings[0].choice}"]`);
    await expect(page.locator(`[data-ending-id="${endings[0].id}"]`)).toBeVisible();
    for (const selector of [
      "#packetButton",
      "#deliverButton",
      "#acknowledgeRouteButton",
      "#skipRouteButton",
    ]) {
      await expect(page.locator(selector)).toBeHidden();
    }
  });
});
