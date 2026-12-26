import { expect, test, type Page } from "@playwright/test";
import { playSteps } from "./helpers/route";
import { packetChoice } from "./helpers/routes";

// Served witness for `aftersign/routeChoicePressing.js`, which mounts its
// press envelope through the shared `mountPressControls` helper (#3677).
// A phone player reaches the packet-choice beat, taps the visible
// "I listened" route choice, and the button arms the press marker. Then a
// route-choice button is re-inserted after startup and tapped: the helper's
// MutationObserver must attach the envelope to the new node too.

const PHONE_VIEWPORT = { width: 390, height: 844 } as const;
const WAIT_MS = 15_000;
const PRESS_ATTR = "data-aftersign-route-choice-press";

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
  await expect(page.locator(`[data-beat-id="${beatId}"]`)).toBeVisible({
    timeout: WAIT_MS,
  });
}

test.describe("AFTERSIGN route-choice press juice", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  test("the visible route choice compresses on a real touch, including a re-inserted button", async ({ page }) => {
    test.setTimeout(120_000);
    const slot = `route-choice-press-juice-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    // packet-choice saves nothing durable yet, so it has no recorded
    // checkpoint to seed; play the shared route's steps (as
    // next-job-clears-route-selection.spec.ts does).
    await playSteps(page, `/aftersign/?slot=${slot}&player=e2e-${slot.slice(-6)}`, packetChoice().steps);
    await waitForReady(page);
    await waitForBeat(page, "packet-choice");

    const acknowledge = page.locator("#acknowledgeRouteButton");
    await expect(acknowledge).toBeVisible({ timeout: WAIT_MS });
    await expect(acknowledge).toHaveText("I listened");

    // Record the marker via a MutationObserver so the hold timer clearing it
    // cannot hide whether the tap armed the envelope.
    await acknowledge.evaluate((element, attr) => {
      const record = { armed: false };
      (window as unknown as { __routePressRecord?: typeof record }).__routePressRecord = record;
      new MutationObserver(() => {
        record.armed ||= element.getAttribute(attr) === "pressing";
      }).observe(element, { attributes: true, attributeFilter: [attr] });
    }, PRESS_ATTR);
    await acknowledge.tap();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { __routePressRecord?: { armed: boolean } })
              .__routePressRecord?.armed,
        ),
      )
      .toBe(true);
    await expect(acknowledge).toHaveText(/you listened/i);

    // Re-insert the "I ran early" button after startup (a fresh node with no
    // listeners) and tap it as a player would. Fails if the shared helper's
    // observer misses dynamically inserted route choices.
    await page.evaluate(() => {
      const current = document.querySelector("#routeChoice button#skipRouteButton");
      if (!current) throw new Error("#skipRouteButton missing at packet-choice");
      const replacement = document.createElement("button");
      replacement.id = "skipRouteButton";
      replacement.type = "button";
      replacement.textContent = "I ran early";
      replacement.style.setProperty("--aftersign-route-choice-press-hold-ms", "5000ms");
      current.replaceWith(replacement);
    });
    const reinserted = page.locator("#routeChoice button#skipRouteButton");
    await expect(reinserted).toBeVisible({ timeout: WAIT_MS });
    await reinserted.tap();
    await expect(reinserted).toHaveAttribute(PRESS_ATTR, "pressing");
    await expect(reinserted).toHaveCSS("transform", /matrix/);
  });
});
