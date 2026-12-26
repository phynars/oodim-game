import { expect, test } from "@playwright/test";

const PHONE_VIEWPORT = { width: 390, height: 844 };
const WAIT_MS = 10_000;

async function waitForBeat(page: import("@playwright/test").Page, beat: string) {
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            (window as unknown as { __game?: { scene?: { beat?: string } } }).__game
              ?.scene?.beat ?? null,
        ),
      { timeout: WAIT_MS },
    )
    .toBe(beat);
}

test.describe("AFTERSIGN packet-offer press juice", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  test("the visible packet offer compresses on a real touch before advancing", async ({ page }) => {
    await page.goto(`/aftersign/?slot=packet-offer-press-juice-${Date.now()}`, {
      waitUntil: "load",
    });
    await waitForBeat(page, "packet-offered");

    const packet = page.locator("#packetButton");
    await expect(packet).toBeVisible({ timeout: WAIT_MS });
    await expect(packet).toBeEnabled({ timeout: WAIT_MS });

    const base = await packet.boundingBox();
    expect(base).not.toBeNull();
    if (!base) throw new Error("visible packet button has no bounding box");

    // Observe the DOM mutation instead of relying on event-listener order.
    // This fails if the visible button's pointer input never arms the envelope.
    await packet.evaluate((element) => {
      const record = { armed: false };
      (window as unknown as { __packetPressRecord?: typeof record }).__packetPressRecord = record;
      new MutationObserver(() => {
        record.armed ||= element.getAttribute("data-aftersign-packet-press") === "pressing";
      }).observe(element, {
        attributes: true,
        attributeFilter: ["data-aftersign-packet-press"],
      });
    });
    // A real touch on the visible button. The observer keeps the arm even
    // after the hold timer clears the marker.
    await packet.tap();
    await expect.poll(() => page.evaluate(
      () => (window as unknown as { __packetPressRecord?: { armed: boolean } }).__packetPressRecord?.armed,
    )).toBe(true);

    await waitForBeat(page, "packet-choice");

    // A later rendered packet control must not inherit the initial-markup-only
    // envelope. With observation enabled, this real touch would stamp the marker.
    await page.evaluate(() => {
      const replacement = document.createElement("button");
      replacement.id = "packetButton";
      replacement.textContent = "Packet";
      // Long hold: if the envelope were (wrongly) applied, the marker would
      // still be present when the post-tap assertion runs.
      replacement.style.setProperty("--aftersign-packet-press-hold-ms", "5000ms");
      document.body.append(replacement);
      // Record any arming from insertion onward, so a short-lived marker that
      // cleared before the assertion still fails the test.
      const record = { armed: false };
      (window as unknown as { __dynamicPacketPressRecord?: typeof record }).__dynamicPacketPressRecord =
        record;
      new MutationObserver(() => {
        record.armed ||= replacement.getAttribute("data-aftersign-packet-press") === "pressing";
      }).observe(replacement, {
        attributes: true,
        attributeFilter: ["data-aftersign-packet-press"],
      });
    });
    const dynamicPacket = page.locator("#packetButton").last();
    await expect(dynamicPacket).toBeVisible();
    await dynamicPacket.tap();
    await expect(dynamicPacket).not.toHaveAttribute("data-aftersign-packet-press", "pressing");
    // Let any late arm land: flush two animation frames (state-quiesced, not
    // a wall-clock wait). Arming is synchronous on pointer input, and the
    // 5000ms hold above keeps a wrongly applied marker set well past this.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    expect(
      await page.evaluate(
        () =>
          (window as unknown as { __dynamicPacketPressRecord?: { armed: boolean } })
            .__dynamicPacketPressRecord?.armed,
      ),
    ).toBe(false);
  });
});
