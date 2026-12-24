import { expect, test, type Page } from "@playwright/test";
import { playSteps } from "./helpers/route";
import { nextJob } from "./helpers/routes";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

// AFTERSIGN third remembering NPC — acknowledgment survives a real
// served-page reload (#2448).
//
// What is NEW here vs. the existing coverage:
//   - `aftersign-red-tag-recipient-served.spec.ts` (#2446) proves the
//     acknowledgment renders IN-SESSION right after the red-tag tap.
//     It never reloads.
//   - `apps/web/src/aftersign/harness/windowGameHarnessBoot.test.ts`
//     round-trips `save()` → `load()` in vitest through harness verbs,
//     not through the served page's cold-boot hydration.
// This spec covers the gap: after a tap-driven red-tag delivery, a
// real `page.reload()` must re-run the cold-boot hydration in
// `aftersign/main.js` (search `let aftersignVerticalSlice`, which reads
// `stored.redTagDeliveredToThirdNpc`), and the render block (search
// `#aftersignRedTagRecipientLine`) must still stamp the recognizes-player
// disposition. If the persisted flag is dropped from
// `createPersistHelpers`' payload or the cold-boot hydration stops
// reading it, the reloaded page falls back to "awaiting-delivery"
// and this spec goes red.
//
// Contract, not copy: the assertions target the data attributes the
// served render block owns (`data-aftersign-red-tag-recipient`
// disposition id and `data-aftersign-red-tag-recipient-count`).
// The authored line text comes from
// `resolveAftersignRememberingNpcDialogue` and is not hard-coded here,
// so a copy edit does not break this spec. The only text check is that
// the paragraph is non-empty and matches the text from before the reload.

const PHONE_VIEWPORT = { width: 390, height: 844 } as const;
const WAIT_MS = 15_000;
const RECIPIENT_LINE = "#aftersignRedTagRecipientLine";
const DISPOSITION_ATTR = "data-aftersign-red-tag-recipient";
const COUNT_ATTR = "data-aftersign-red-tag-recipient-count";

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

async function tapChoice(page: Page, choiceId: string): Promise<void> {
  const choice = page.locator(
    `button[data-choice-id="${choiceId}"]:not([disabled])`,
  );
  await expect(choice).toBeVisible({ timeout: WAIT_MS });
  await choice.tap();
}

test.describe("AFTERSIGN third remembering NPC — acknowledgment after served reload (#2448)", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  test("accepting the second packet persists before delivery across page.reload() (#3454)", async ({ page }) => {
    test.setTimeout(120_000);
    const slot = `red-tag-acceptance-reload-${Date.now()}`;
    await playSteps(page, `/aftersign/?slot=${slot}`, nextJob("blunt").steps);
    await waitForReady(page);

    // Drive acceptance through the visible phone control. main.js stamps
    // data-packet-job="red-tag" synchronously, BEFORE its awaited
    // forceSave() starts, so that attribute proves nothing about the save.
    // Wait for the server to answer the PUT that carries the acceptance
    // fact, then for the receipt that renders only after forceSave resolves.
    const acceptanceSaved = page.waitForResponse(
      (response) => {
        const request = response.request();
        if (request.method() !== "PUT" || !response.ok()) return false;
        if (!new URL(request.url()).pathname.startsWith("/aftersign/save/")) return false;
        try {
          const body = request.postDataJSON() as {
            payload?: { player?: { redTagAccepted?: unknown } };
          } | null;
          return body?.payload?.player?.redTagAccepted === true;
        } catch {
          return false;
        }
      },
      { timeout: 60_000 },
    );
    await tapChoice(page, "accept-second-packet");
    await acceptanceSaved;
    await expect(page.locator("#ioSecondPacketPointer")).toHaveText(
      "Accepted. Second packet is yours. Deliver it to Saint Orra.",
      { timeout: WAIT_MS },
    );

    await page.reload({ waitUntil: "load" });
    await waitForReady(page);
    await waitForBeat(page, "io-next-job");

    // The durable ending fact and restored control agree on the accepted flow.
    await expect.poll(() => page.evaluate(() => window.__game?.player.redTagAccepted))
      .toBe(true);
    await expect(page.locator("#packetButton")).toHaveAttribute(
      "data-packet-job",
      "red-tag",
    );
    await expect(page.locator("#packetButton")).toHaveText("Red tag — Saint Orra · Keep the seal");
  });

  test("red-tag delivery persists across page.reload() and the recipient still recognizes the player", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const slot = `red-tag-recipient-reload-${Date.now()}`;

    // (1) First visit, no flag set. The served page renders no
    // recipient line at all, and there is no recognizes-player
    // disposition anywhere in the DOM.
    await playSteps(page, `/aftersign/?slot=${slot}`, nextJob("blunt").steps);
    await waitForReady(page);
    await expect(page.locator(RECIPIENT_LINE)).toHaveCount(0);
    await expect(
      page.locator(`[${DISPOSITION_ATTR}="recognizes-player"]`),
    ).toHaveCount(0);

    // (2) Red-tag delivery, tapped like a player would — accepting the
    // second packet first (#2790 gates the recipient memory on it).
    await tapChoice(page, "accept-second-packet");
    await page.locator("#deliverButton").tap();
    await waitForBeat(page, "packet-offered");
    const packetButton = page.locator("#packetButton");
    await expect(packetButton).toHaveAttribute("data-packet-job", "red-tag");
    // #2811: pick the night-transfer offer so Io's return line is
    // keyed on player.selectedJobOfferId, which must survive reload.
    const nightTransfer = page.locator("#job-offer-job-night-transfer");
    await expect(nightTransfer).toBeVisible({ timeout: WAIT_MS });
    await nightTransfer.tap();
    await packetButton.tap();
    await waitForBeat(page, "packet-choice");
    await tapChoice(page, "acknowledge-kiosk");
    await tapChoice(page, "deliver-packet");
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    await expect(page.locator("#line")).toContainText(
      "Night transfer reached Saint Orra",
    );

    const line = page.locator(RECIPIENT_LINE);
    await expect(line).toBeVisible({ timeout: WAIT_MS });
    await expect(line).toHaveAttribute(DISPOSITION_ATTR, "recognizes-player");
    await expect(line).toHaveAttribute(COUNT_ATTR, "1");
    const inSessionText = (await line.textContent())?.trim() ?? "";
    expect(inSessionText.length).toBeGreaterThan(0);

    // (3) Reload/return. This re-runs cold-boot hydration from the
    // persisted save for the same slot.
    await page.reload({ waitUntil: "load" });
    await waitForReady(page);
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");

    // #2811: Io's job-keyed line is rebuilt from the hydrated
    // selectedJobOfferId, not the generic red-tag fallback.
    await expect(page.locator("#line")).toContainText(
      "Night transfer reached Saint Orra",
    );

    // (4) The acknowledgment is still rendered after the reload. The
    // disposition id comes from the restored
    // `redTagDeliveredToThirdNpc` flag, not from in-memory session state.
    const reloadedLine = page.locator(RECIPIENT_LINE);
    await expect(reloadedLine).toBeVisible({ timeout: WAIT_MS });
    await expect(reloadedLine).toHaveAttribute(
      DISPOSITION_ATTR,
      "recognizes-player",
    );
    await expect(reloadedLine).toHaveAttribute(COUNT_ATTR, "1");
    await expect(reloadedLine).toHaveText(inSessionText);
  });
});
