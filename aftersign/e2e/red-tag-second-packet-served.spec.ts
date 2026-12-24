import { expect, test, type Page } from "@playwright/test";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

const WAIT_MS = 60_000;

declare global {
  interface Window {
    __game?: {
      version?: number;
      scene?: { ready?: boolean };
      getSnapshot?: () => { scene: { beat: string } };
    };
  }
}

async function waitForReady(page: Page): Promise<void> {
  await page.waitForFunction(
    () => window.__game?.version === 1 && window.__game?.scene?.ready === true,
    undefined,
    { timeout: WAIT_MS },
  );
}

async function waitForBeat(page: Page, beat: string): Promise<void> {
  await expect.poll(
    () => page.evaluate(() => window.__game?.getSnapshot?.().scene.beat),
    { timeout: WAIT_MS },
  ).toBe(beat);
}

async function tap(page: Page, selector: string): Promise<void> {
  const target = page.locator(selector);
  await expect(target).toBeVisible({ timeout: WAIT_MS });
  await expect(target).toBeEnabled();
  await target.tap();
}

test.describe("AFTERSIGN red-tag second packet", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("takes Saint Orra's red-tag route instead of replaying the blue route", async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto(`/aftersign/?slot=red-tag-second-packet-${Date.now()}`, { waitUntil: "load" });
    await waitForReady(page);

    await tap(page, "#deliverButton");
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    await tap(page, "#acknowledgeRouteButton");
    await waitForBeat(page, "return-tone-choice");
    await tap(page, "#deliverButton");
    await waitForBeat(page, "io-next-job");

    const secondPacket = page.locator('button[data-choice-id="accept-second-packet"]');
    await expect(secondPacket).toHaveText("Take the second packet (the red tag)");
    await secondPacket.tap();
    // The red-tag acceptance starts a new job before the player chooses its
    // route. The earlier blue-job choice must not remain selected.
    await expect(page.locator("#acknowledgeRouteButton")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    // #3299: the packet-first path (tap the red tag before Deliver) must not
    // inherit the blue job's delivered/route outcome.
    await expect.poll(
      () => page.evaluate(() => {
        const packet = (window.__game?.getSnapshot?.() as unknown as {
          packet?: { delivered?: boolean; route?: string | null };
        })?.packet;
        return { delivered: packet?.delivered, route: packet?.route ?? null };
      }),
      { timeout: WAIT_MS },
    ).toEqual({ delivered: false, route: null });
    await tap(page, "#deliverButton");
    await waitForBeat(page, "packet-offered");

    await expect(page.locator("#packetButton")).toHaveText("Red tag — Saint Orra · Keep the seal");
    await expect(page.locator("#packetButton")).toHaveAttribute("data-packet-job", "red-tag");
    await expect(page.locator("#offeredJobs")).toContainText(/Saint Orra/i);
    await expect(page.locator("#offeredJobs")).not.toContainText(/Blue packet/i);

    await tap(page, "#packetButton");
    await waitForBeat(page, "packet-choice");
    await tap(page, "#deliverButton");
    await waitForBeat(page, "packet-delivered");
    await expect(page.locator("#line")).not.toContainText(/blue route/i);
  });
});
