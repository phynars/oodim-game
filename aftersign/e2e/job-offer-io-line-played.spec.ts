import { expect, test, type Page } from "@playwright/test";
import { AFTERSIGN_JOB_OFFER_COPY } from "../../apps/web/src/aftersign/aftersignJobOfferCopy.js";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";
import { playRoute } from "./helpers/route";
import { nextJob } from "./helpers/routes";

// AFTERSIGN #2544 — the trusted (sealed-packet) offer's Io line must be
// VISIBLE on the served page, inside `#offeredJobs`, as the
// `<p data-aftersign-job-offer-io-line>` row rendered by
// aftersign/main.js renderText() (packet-offered beat).
//
// Proven by real taps on one slot — no localStorage seeding, no
// `window.__game` state mutation (the only `window.__game` read is the
// scene-ready gate). Tap script mirrors
// `job-offer-route-risk-copy-played.spec.ts`, which already proves that
// this loop resolves the TRUSTED offer branch with the packet kept sealed.
//
// Copy strings are imported from
// `apps/web/src/aftersign/aftersignJobOfferCopy.js` (firstRun.ioLine /
// trusted.ioLine) so a render drift or an empty line reds this spec.

const WAIT_MS = 10_000;
const COLD_START_MS = 45_000;
const PHONE_VIEWPORT = { width: 375, height: 812 } as const;

// Derived from the copy module (single source of truth) — no duplicated
// literals, so a copy revision cannot drift from this spec.
const FIRST_RUN_IO_LINE: string = AFTERSIGN_JOB_OFFER_COPY.firstRun.ioLine;
const TRUSTED_IO_LINE: string = AFTERSIGN_JOB_OFFER_COPY.trusted.ioLine;

const IO_LINE_SELECTOR = "#offeredJobs [data-aftersign-job-offer-io-line]";

async function waitForReady(page: Page): Promise<void> {
  await page.waitForFunction(
    () =>
      (window as unknown as { __game?: { scene?: { ready?: boolean } } })
        .__game?.scene?.ready === true,
    undefined,
    { timeout: WAIT_MS },
  );
}

async function waitForBeat(page: Page, beatId: string): Promise<void> {
  await expect(
    page.locator(`[data-beat-id="${beatId}"]`),
    `story line should visibly reach beat "${beatId}"`,
  ).toBeVisible({ timeout: WAIT_MS });
}

async function tapChoice(page: Page, choiceId: string): Promise<void> {
  const choice = page
    .locator(`button[data-choice-id="${choiceId}"]:not([disabled])`)
    .first();
  await expect(
    choice,
    `choice "${choiceId}" should be visible and tappable`,
  ).toBeVisible({ timeout: WAIT_MS });
  await choice.click();
}

async function tapReturnReason(page: Page, reason: string): Promise<void> {
  const button = page
    .locator(`button[data-return-reason="${reason}"]:not([disabled])`)
    .first();
  await expect(
    button,
    `return-tone "${reason}" should be visible and tappable`,
  ).toBeVisible({ timeout: WAIT_MS });
  await button.click();
}

test.describe("AFTERSIGN job-offer Io line — played, sealed packet (#2544)", () => {
  test("the looped return after a sealed delivery shows Io's trusted offer line in the tray", async ({
    page,
  }) => {
    test.setTimeout(COLD_START_MS);
    await page.setViewportSize(PHONE_VIEWPORT);

    const slot = `job-offer-io-line-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    await waitForReady(page);

    // FIRST VISIT — no delivery-outcome fact → firstRun ioLine visible.
    await waitForBeat(page, "packet-offered");
    const ioLine = page.locator(IO_LINE_SELECTOR);
    await expect(
      ioLine,
      "Io offer line must render inside the served #offeredJobs tray",
    ).toBeVisible({ timeout: WAIT_MS });
    await expect(ioLine).toHaveText(FIRST_RUN_IO_LINE, { timeout: WAIT_MS });

    // Play one full loop with the packet kept SEALED.
    await page.locator("#job-offer-job-safe-delivery").click();
    await page.locator("#packetButton").click();
    await waitForBeat(page, "packet-choice");
    await tapChoice(page, "acknowledge-kiosk");
    await tapChoice(page, "deliver-packet");
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    // Kind return keeps the trusted branch; a blunt return after a
    // sealed delivery now resolves the distinct bluntReturn offer (#3224).
    await tapReturnReason(page, "kind");
    await waitForBeat(page, "return-tone-choice");
    await tapChoice(page, "ask-for-next-job");
    await waitForBeat(page, "io-next-job");
    await tapChoice(page, "deliver-packet");

    // LOOPED RETURN — sealed fact in Io's memory → trusted branch.
    // The visible tray row must carry the trusted ioLine verbatim.
    await waitForBeat(page, "packet-offered");
    await expect(
      ioLine,
      "Io offer line must still render at the looped packet-offered",
    ).toBeVisible({ timeout: WAIT_MS });
    await expect(
      ioLine,
      "sealed-packet return must show Io's trusted offer line",
    ).toHaveText(TRUSTED_IO_LINE, { timeout: WAIT_MS });
    await expect(ioLine, "exactly one Io offer line in the tray").toHaveCount(1);

    // #3446: after the player taps the visible next-job control ("Take
    // another safe job"), the memory-specific line must remain fully
    // readable rather than landing above the phone viewport. Check right
    // after the tap and again once the post-tap scroll has settled.
    const nextJob = page
      .locator("#offeredJobs button", { hasText: "Take another safe job" })
      .first();
    await expect(nextJob, "the next safe job is visible and tappable").toBeVisible({
      timeout: WAIT_MS,
    });
    await nextJob.click();
    await expect(
      page.locator("[data-aftersign-job-take-ack]"),
      "the tap lands: Io's job-accepted receipt renders",
    ).toBeVisible({ timeout: WAIT_MS });
    for (const phase of ["immediately", "after layout settles"]) {
      if (phase === "after layout settles") {
        // State-quiesced: wait until the page scroll position is unchanged
        // across several animation frames (the reveal pins over two rAFs).
        await page.waitForFunction(
          () =>
            new Promise<boolean>((resolve) => {
              const start = window.scrollY;
              let frames = 0;
              const tick = () => {
                frames += 1;
                if (window.scrollY !== start) return resolve(false);
                if (frames >= 6) return resolve(true);
                requestAnimationFrame(tick);
              };
              requestAnimationFrame(tick);
            }),
          undefined,
          { timeout: WAIT_MS },
        );
      }
      const rect = await ioLine.evaluate((element) => {
        const { top, bottom, height } = element.getBoundingClientRect();
        return { top, bottom, height };
      });
      expect(rect.height, `Io line has height ${phase}`).toBeGreaterThan(0);
      // 1px tolerance absorbs sub-pixel layout rounding from scrollIntoView.
      expect(rect.top, `Io line top stays on-screen ${phase}`).toBeGreaterThanOrEqual(-1);
      expect(rect.bottom, `Io line bottom stays on-screen ${phase}`).toBeLessThanOrEqual(
        PHONE_VIEWPORT.height + 1,
      );
    }

    // Phone-fit (#2545 F1): the long trusted line must wrap inside the
    // phone viewport, and must not widen the tray's other rows.
    for (const selector of [
      IO_LINE_SELECTOR,
      "#offeredJobs [data-aftersign-job-offer-route-risk]",
    ]) {
      const rect = await page.locator(selector).first().evaluate((element) => {
        const { left, right, width } = element.getBoundingClientRect();
        return { left, right, width };
      });
      expect(rect.width, `${selector} must have width`).toBeGreaterThan(0);
      expect(rect.left, `${selector} left edge on-screen`).toBeGreaterThanOrEqual(0);
      expect(rect.right, `${selector} right edge inside phone`).toBeLessThanOrEqual(
        PHONE_VIEWPORT.width,
      );
    }

    // Replacement, not accumulation: the firstRun line is gone.
    await expect(
      page.locator(IO_LINE_SELECTOR, { hasText: FIRST_RUN_IO_LINE }),
      "firstRun Io line must NOT render on the sealed return",
    ).toHaveCount(0);
  });

  // #3446 (reported at 390×844): after a blunt return and a sealed
  // re-delivery, Io's "You brought my blue seal back unbroken…" line sits
  // in #line above the tray. Tapping "Take another safe job" mounts the
  // job-take receipt under it; the reveal scroll then sliced #line at the
  // top edge. Io's line must stay wholly readable or wholly scrolled off.
  // playRoute() drives the route with `.tap()`, which needs a touch context.
  test.describe("phone touch lane", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("taking another safe job after a blunt return never slices Io's blue-seal line at the top (#3446)", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const id = `io-line-3446-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await playRoute(page, `/aftersign/?slot=${id}&player=${id}`, nextJob("blunt"));
    await waitForBeat(page, "io-next-job");
    await tapChoice(page, "deliver-packet");
    await waitForBeat(page, "packet-offered");
    const line = page.locator("#line");
    await expect(line).toContainText("You brought my blue seal back unbroken.", {
      timeout: WAIT_MS,
    });
    const nextJobButton = page
      .locator("#offeredJobs button", { hasText: "Take another safe job" })
      .first();
    await expect(nextJobButton).toBeVisible({ timeout: WAIT_MS });
    await nextJobButton.click();
    await expect(page.locator("[data-aftersign-job-take-ack]")).toBeVisible({
      timeout: WAIT_MS,
    });
    // Wait for the post-tap reveal scroll to settle (scrollY unchanged over
    // several frames), then require #line is not sliced by the top edge.
    await page.waitForFunction(
      () =>
        new Promise<boolean>((resolve) => {
          const start = window.scrollY;
          let frames = 0;
          const tick = () => {
            frames += 1;
            if (window.scrollY !== start) return resolve(false);
            if (frames >= 10) return resolve(true);
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }),
      undefined,
      { timeout: WAIT_MS },
    );
    await expect
      .poll(
        async () =>
          line.evaluate((element) => {
            const { top, bottom } = element.getBoundingClientRect();
            return top >= -1 || bottom <= 1 ? "readable" : `sliced top=${Math.round(top)}`;
          }),
        { timeout: WAIT_MS, intervals: [100, 250, 500, 1000] },
      )
      .toBe("readable");
    await expect(
      page.locator('[data-aftersign-job-offer-brief="blunt-return"]'),
      "the blunt-return brief stays in the phone viewport (#3424)",
    ).toBeInViewport({ ratio: 0.99 });
  });
  });
});
