import { expect, test } from "@playwright/test";
import { tap as tapVisible } from "./helpers/playToDoor";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

test.describe("job-step progress hierarchy", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("offers one primary visible progress action while flavour responses stay distinct", async ({ page }) => {
    const slot = `job-step-primary-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    // #3302 made tapAdvance require a named destination. Each step here is
    // gated by tap() waiting for the next control to be visible instead.
    const tap = (selector: string) => tapVisible(page, selector);
    await expect(page.locator('[data-beat-id="packet-offered"]')).toBeVisible();
    await tap('#job-offer-job-safe-delivery');
    await tap('#packetButton');
    await tap('button[data-aftersign-tap-choice="take-the-long-way"]');
    await tap('#acknowledgeRouteButton');
    await tap('#deliverButton');
    await returnToIoAfterDelivery(page);
    await tap('#acknowledgeRouteButton');
    await tap('#deliverButton');
    await expect(page.locator('[data-beat-id="io-next-job"]')).toBeVisible();

    const primary = page.locator('[data-aftersign-choice-kind="primary"]');
    const flavour = page.locator('#routeChoice [data-aftersign-choice-kind="flavour"]');
    await expect(primary).toHaveCount(1);
    await expect(primary).toHaveText("View next jobs");
    await expect(primary).toHaveAttribute("aria-description", "Opens the next job board");
    await expect(flavour).toHaveCount(2);
    await expect(flavour.first()).toHaveAttribute(
      "aria-description",
      "Optional response; this does not advance the job",
    );
    await expect(flavour.first()).toHaveAttribute(
      "title",
      "Optional response; this does not advance the job",
    );
    await expect(primary).toHaveAttribute("title", "Opens the next job board");
    // The vigil is a real choice on this beat (#2261/#2577): its buttons
    // must stay tappable, and none of them may claim the primary slot.
    const vigil = page.locator("#vigilChoice");
    await expect(vigil).toBeVisible();
    // #3265: the tray opens collapsed behind one opener; its actions show
    // only once the player taps it.
    const opener = vigil.locator("#openVigilChoiceButton");
    await expect(opener).toBeVisible();
    await expect(vigil.locator("button[data-choice-id]:visible")).toHaveCount(0);
    await opener.tap();
    await expect(vigil.locator("button[data-choice-id]:enabled:visible")).toHaveCount(3);
    // Sparing and lighting the vigil both continue to the Unlit Door;
    // meeting Orra is talk only (main.js meet-orra branch: no
    // story.endingId change).
    const meetOrra = vigil.locator("#meetOrraButton");
    await expect(meetOrra).toContainText("Episode 1 continues");
    await expect(meetOrra).not.toContainText("end Episode 1");
    await expect(vigil.locator("#lightVigilButton")).toContainText("continue to the Unlit Door");
    await expect(vigil.locator("#lightVigilButton")).not.toContainText("end Episode 1");
    // #3552: Spare continues to the red-tag return, not an Episode 1 end.
    await expect(vigil.locator("#spareVigilButton")).toContainText("continue to the Unlit Door");
    await expect(vigil.locator("#spareVigilButton")).not.toContainText("end Episode 1");
    await expect(vigil.locator('[data-aftersign-choice-kind="primary"]')).toHaveCount(0);

    // Tap Meet Saint Orra: the copy says the episode continues, so the
    // ending must stay unset and the job step must stay available.
    await meetOrra.tap();
    await expect
      .poll(() =>
        page.evaluate(() => (window as any).__game?.npcs?.orra?.lastLineId ?? null),
      )
      .not.toBeNull();
    expect(
      await page.evaluate(() => (window as any).__game?.story?.endingId ?? null),
    ).toBeNull();
    await expect(page.locator('[data-beat-id="io-next-job"]')).toBeVisible();
    await expect(primary).toHaveCount(1);
    await expect(meetOrra).toBeDisabled();
    await expect(meetOrra).toHaveText("Saint Orra heard you. Next: View next jobs.");
    await expect(meetOrra).toBeInViewport({ ratio: 1 });
    await expect(primary).toBeInViewport({ ratio: 1 });

    await primary.tap();
    await expect(page.locator('[data-beat-id="packet-offered"]')).toBeVisible();
    await expect(page.locator("#offeredJobs")).toBeVisible();
  });

  test("Light the vigil continues the story instead of ending Episode 1 (#3545)", async ({ page }) => {
    const slot = `issue-3545-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    const tap = (selector: string) => tapVisible(page, selector);

    await tap('#job-offer-job-safe-delivery');
    await tap("#packetButton");
    await tap('button[data-aftersign-tap-choice="take-the-long-way"]');
    await tap("#acknowledgeRouteButton");
    await tap("#deliverButton");
    await returnToIoAfterDelivery(page);
    await tap("#acknowledgeRouteButton");
    await tap("#deliverButton");
    await expect(page.locator('[data-beat-id="io-next-job"]')).toBeVisible();

    await tap("#openVigilChoiceButton");
    const light = page.locator("#lightVigilButton");
    await expect(light).toContainText("continue to the Unlit Door");
    await light.tap();

    // What the player sees next must match the label: the intermediate vigil
    // card, no terminal "End of Episode 1", and the next step on the road.
    // main.js light-vigil calls renderEpisodeOneEnding() with no `terminal`,
    // so src/episodeOneEnding.js stamps data-ending-terminal="false" and the
    // "Saint Orra's vigil" title; terminalEndingRenderer.js then offers
    // "Carry the red tag to Saint Orra". If light-vigil ever becomes a real
    // terminal ending, this test fails and the label must change back.
    const card = page.locator("#episodeOneEnding .episode-one-ending");
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute("data-ending-terminal", "false");
    await expect(card).toContainText("Saint Orra's vigil");
    await expect(page.locator("#episodeOneEnding")).not.toContainText("End of Episode 1");
    const carryRedTag = page.locator(
      'button[data-choice-id="carry-red-tag-to-saint-orra"]:not([disabled])',
    );
    await expect(carryRedTag).toBeVisible();
    await expect(carryRedTag).toHaveText("Carry the red tag to Saint Orra");
  });

  test("resets the page before the second delivery's Io return question (#3526)", async ({ page }) => {
    const slot = `issue-3526-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    const tap = (selector: string) => tapVisible(page, selector);

    await tap('#job-offer-job-safe-delivery');
    await tap("#packetButton");
    await tap('button[data-aftersign-tap-choice="take-the-long-way"]');
    await tap("#acknowledgeRouteButton");
    await tap("#deliverButton");
    await returnToIoAfterDelivery(page);
    await tap("#acknowledgeRouteButton");
    await tap("#deliverButton");
    await expect(page.locator('[data-beat-id="io-next-job"]')).toBeVisible();

    // Saint Orra's visible opener scrolls the phone page. Keep that offset
    // while choosing the next job; the following return must be a new screen.
    await tap("#openVigilChoiceButton");
    await tap("#meetOrraButton");
    await page.mouse.wheel(0, 600);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    await tap("#deliverButton");
    await expect(page.locator('[data-beat-id="packet-offered"]')).toBeVisible();
    await tap('#offeredJobs button[data-offered-job-id="job-night-transfer"]');
    await tap("#packetButton");
    await tap("#acknowledgeRouteButton");
    await tap("#deliverButton");
    await expect(page.locator('[data-beat-id="packet-delivered"]')).toBeVisible();
    // The player swipes down to reach Return to Io, so the return always
    // starts from a page offset (left to timing, the base run was flaky).
    const returnToIo = page
      .locator('button[data-choice-id="return-to-io"]:not([disabled])')
      .filter({ hasText: "Return to Io" });
    await expect(returnToIo).toBeVisible();
    // The card can still be settling when the first swipe lands; swipe again
    // until the page has actually moved.
    await expect(async () => {
      // The page only scrolls when it is taller than the phone. Its extra
      // height is the reveal padding the dialogue pin adds below the HUD, and
      // a later pin removes it (dialogue-scroll-orchestrator.js). Without it
      // the delivered card fits the 844px screen and the wheel cannot move
      // the page. Give the page scroll room so the return still starts from
      // an offset. Resetting that offset is what this test checks.
      await page.evaluate(() => {
        const root = document.scrollingElement || document.documentElement;
        if (root.scrollHeight <= window.innerHeight + 1) {
          document.body.style.paddingBottom = `${window.innerHeight}px`;
        }
      });
      await page.mouse.wheel(0, 2000);
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    }).toPass({ timeout: 15_000 });
    await returnToIo.tap();
    await expect(page.locator('[data-beat-id="io-return-recognition"]')).toBeVisible();

    const returnQuestion = page.locator("#routeChoice");
    await expect(returnQuestion).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(returnQuestion).toBeInViewport({ ratio: 1 });
  });
});
