import { expect, test } from "@playwright/test";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

const WAIT_MS = 10_000;
// The full rendered phone journey completed in 53.8s on the Oct. 2 Chromium
// sandbox run and 29.8s on the Oct. 9 rerun. Keep a bounded 60s budget so
// cold boot and the final rendered tap have headroom, independently of the
// 10s timeout enforced for each beat.
const JOURNEY_TIMEOUT_MS = 60_000;

// M-CONTINUE player proof: after `io-return-recognition`, the served page must
// continue into `return-tone-choice` and `io-next-job` through visible taps only.
// `window.__game` is only observed for scene readiness, never used as input.
test.describe("AFTERSIGN M-CONTINUE visible continuation", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("plays past io-return-recognition into return-tone and next-job by tapping rendered UI", async ({
    page,
  }) => {
    test.setTimeout(JOURNEY_TIMEOUT_MS);

    const slot = `m-continue-visible-continuation-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });

    await page.waitForFunction(
      () => (window as unknown as { __game?: { scene?: { ready?: boolean } } }).__game?.scene?.ready === true,
      undefined,
      { timeout: WAIT_MS },
    );

    const waitForBeat = async (beatId: string) => {
      await expect(
        page.locator(`[data-beat-id="${beatId}"]`),
        `story line should visibly reach beat "${beatId}"`,
      ).toBeVisible({ timeout: WAIT_MS });
    };

    const tapChoice = async (choiceId: string) => {
      const choice = page.locator(`button[data-choice-id="${choiceId}"]:not([disabled])`).first();
      await expect(choice, `choice "${choiceId}" should be visible and tappable`).toBeVisible({ timeout: WAIT_MS });
      await choice.tap();
    };

    await waitForBeat("packet-offered");
    const packetButton = page.locator("#packetButton");
    await expect(packetButton, "packet HUD button should be visible before touch input").toBeVisible({ timeout: WAIT_MS });
    await packetButton.tap();
    await waitForBeat("packet-choice");

    await tapChoice("acknowledge-kiosk");
    await tapChoice("deliver-packet");
    await waitForBeat("packet-delivered");

    await returnToIoAfterDelivery(page);
    await waitForBeat("io-return-recognition");

    const toneChoice = page.locator('button[data-return-reason="blunt"]:not([disabled])').first();
    await expect(toneChoice, "return-tone button should stay visible after recognition").toBeVisible({
      timeout: WAIT_MS,
    });
    await expect(
      page.locator('button[data-choice-id="ask-for-next-job"]'),
      "next-job control must not be exposed before the player chooses a return tone",
    ).toHaveCount(0);
    await toneChoice.tap();
    await waitForBeat("return-tone-choice");

    await tapChoice("ask-for-next-job");
    await waitForBeat("io-next-job");

    const lineNode = page.locator("#line");
    await expect(lineNode).toContainText("You kept the blue packet sealed", { timeout: WAIT_MS });
    await expect(lineNode).toContainText("Take the red tag to Saint Orra", { timeout: WAIT_MS });
  });
});
