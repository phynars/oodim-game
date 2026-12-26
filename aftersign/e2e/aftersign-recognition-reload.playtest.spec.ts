import { expect, test, type Page, type Locator } from "@playwright/test";

import { expectedIoRecognitionLine } from "../src/ioRecognitionDialogue";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

// Playtest: after a phone-player reload, the story restores DIRECTLY to
// `io-return-recognition` with the correct returning-tier line + the
// authored return-tone controls — no extra tap required.
//
// This spec is the "reload" companion to
// aftersign/e2e/packet-delivered-cold-boot-affordance.spec.ts — that one
// uses a fresh browser context (cleared storage) to prove the cold-boot
// affordance at `packet-delivered`; this one uses `page.reload()` in
// the SAME context to prove the phone-player's most common restore
// path (they backgrounded the tab, came back, refreshed) lands on
// recognition, because the live runtime now persists the auto-advanced
// beat (see aftersign/main.js deliverPacket(): the 1180ms setTimeout
// calls `persistAuthoritative({ dirty: true })` AFTER `setBeat(
// "io-return-recognition")`, so reload stays on recognition rather
// than snapping back to the stale `packet-delivered` save).
//
// Runtime premises this spec depends on (validated against shipped code
// on 2026-10-15):
//   1. `deliverPacket()` writes the durable save TWICE: once at
//      `packet-delivered` (synchronous), once at
//      `io-return-recognition` inside the 1180ms setTimeout AFTER
//      `setBeat(...)`. The second write wins; reload restores to
//      `io-return-recognition`, NOT `packet-delivered`.
//   2. The RETURNING-tier line for outcome=sealed + routeListened=false
//      is Io's canonical copy in aftersign/src/ioRecognitionDialogue.ts:
//      "I remember you: blue seal, unbroken. The kiosk kept the route;
//      I kept your name beside it." — NOT "You came back…" (that line
//      lives in aftersign/src/ioReturningSession.ts and speaks at
//      `packet-delivered`, a different beat). Both pre- and post-reload
//      assertions here go through `expectedIoRecognitionLine(...)` so
//      the copy contract stays owned by a single module.
//   3. `skip-kiosk-acknowledge` (NOT `acknowledge-kiosk`) keeps
//      `routeListened=false` so the RETURNING tier speaks — tapping
//      `acknowledge-kiosk` would flip the story into the deep-recall
//      tier and this spec's assertions would falsify on both sides of
//      the reload.
//   4. Wait for beats via the rendered `[data-beat-id="…"]` node, not
//      `window.__game.scene.beat` — the DOM is the played surface, and
//      `data-beat-id` is the contract asserted by
//      apps/web/src/aftersign/servedSurface.contract.test.ts. The
//      served surface does NOT set `data-aftersign-beat` on <html>;
//      polling that attribute (as an earlier rewrite of this spec did)
//      times out. Two sibling specs document this exact mistake —
//      io-voice-served.spec.ts:88-89 and
//      m-continue-next-packet-loop-buttons-enabled.spec.ts:17.
//   5. Timeouts match the sibling visual-feel spec (60s per beat,
//      180s test ceiling) because the reload path re-runs the WebGL
//      cold-start under SwiftShader on CI.
//   6. `hasTouch: true` is required on the phone context. Without it
//      `#packetButton.tap()` throws
//      `locator.tap: The page does not support tap.` — see
//      io-voice-served.spec.ts:74-80 for the same requirement on every
//      phone-tap spec in this directory.

const PHONE_VIEWPORT = { width: 390, height: 844 };
const COLD_START_MS = 180_000;
const WAIT_MS = 60_000;

const SEALED_RECOGNITION_LINE = expectedIoRecognitionLine("sealed", false);

async function waitForBeat(page: Page, beatId: string): Promise<Locator> {
  const beatNode = page.locator(`[data-beat-id="${beatId}"]`);
  await expect(
    beatNode,
    `story line should reach beat "${beatId}"`,
  ).toBeVisible({ timeout: WAIT_MS });
  return beatNode;
}

async function tapChoice(page: Page, choiceId: string): Promise<void> {
  const choice = page
    .locator(`button[data-choice-id="${choiceId}"]:not([disabled])`)
    .first();
  await expect(
    choice,
    `visible dialogue control for "${choiceId}" should be present`,
  ).toBeVisible({ timeout: WAIT_MS });
  await choice.click();
}

test.describe("AFTERSIGN recognition reload playtest", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  test("keeps Io's recognition beat and rendered tone controls after a phone-player reload", async ({
    page,
  }) => {
    test.setTimeout(COLD_START_MS);

    const slot = `recognition-reload-${Date.now()}`;
    await page.goto(`/aftersign/index.html?slot=${slot}`, { waitUntil: "load" });

    // --- Play from a fresh save to io-return-recognition via taps only.
    await waitForBeat(page, "packet-offered");
    const packet = page.locator("#packetButton");
    await expect(packet, "#packetButton should be visible at packet-offered").toBeVisible({
      timeout: WAIT_MS,
    });
    await packet.tap();

    await waitForBeat(page, "packet-choice");
    // skip-kiosk-acknowledge keeps routeListened=false so the RETURNING
    // tier of ioRecognitionDialogue speaks at io-return-recognition.
    await tapChoice(page, "skip-kiosk-acknowledge");
    await tapChoice(page, "deliver-packet");
    await waitForBeat(page, "packet-delivered");

    // The runtime auto-advances into the recognition beat after
    // deliverPacket()'s ~1180ms setTimeout — the SECOND auto-save fires
    // AFTER `setBeat("io-return-recognition")` so reload will restore
    // to this beat, not `packet-delivered`.
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    await expect(page.locator("#line")).toHaveText(SEALED_RECOGNITION_LINE, {
      timeout: WAIT_MS,
    });
    await expect(
      page.getByRole("button", { name: "Kind return", exact: true }),
    ).toBeVisible({ timeout: WAIT_MS });

    // --- Reload. Both auto-saves have fired; the LATER one
    // (post-`setBeat("io-return-recognition")`) is the one that
    // persists. The phone-player path must restore directly to
    // `io-return-recognition` with the sealed-outcome line + the
    // "Kind return" tone control intact — no "Return to Io" tap.
    await page.reload({ waitUntil: "load" });

    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    await expect(page.locator("#line")).toHaveText(SEALED_RECOGNITION_LINE, {
      timeout: WAIT_MS,
    });
    const kindReturn = page.getByRole("button", { name: "Kind return", exact: true });
    await expect(kindReturn).toBeVisible({ timeout: WAIT_MS });

    // #3684: the restored recognition beat (re-armed by the extracted
    // recognition-beat orchestrator) must close its window and accept the
    // tone tap through the RECOGNITION_SETTLE_MS gate — a broken binding
    // throws in the tap handler and the story never leaves recognition.
    await kindReturn.tap();
    await waitForBeat(page, "return-tone-choice");
  });

  // Served-path guard for the main.js rewire onto
  // `selectIoRecognitionDialogue` (aftersign/src/ioRecognitionOrchestration.ts).
  // The deep-recall tier is the ONLY tier gated on `memory` reaching the
  // selector (route-attention `object === "done"`). If the orchestration
  // boundary dropped `memory`, this listened-route player would hear the
  // RETURNING line instead. Reached by taps + reload only — no
  // window.__game state injection.
  test("speaks Io's deep-recall line after acknowledging the kiosk, across a phone-player reload", async ({
    page,
  }) => {
    test.setTimeout(COLD_START_MS);

    const slot = `recognition-reload-deep-${Date.now()}`;
    await page.goto(`/aftersign/index.html?slot=${slot}`, { waitUntil: "load" });

    await waitForBeat(page, "packet-offered");
    const packet = page.locator("#packetButton");
    await expect(packet, "#packetButton should be visible at packet-offered").toBeVisible({
      timeout: WAIT_MS,
    });
    await packet.tap();

    await waitForBeat(page, "packet-choice");
    // acknowledge-kiosk flips routeListened=true → deep-recall tier
    // (see premise 3 in the header comment).
    await tapChoice(page, "acknowledge-kiosk");
    await tapChoice(page, "deliver-packet");
    await waitForBeat(page, "packet-delivered");

    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    const deepLine = expectedIoRecognitionLine("sealed", true);
    await expect(page.locator("#line")).toHaveText(deepLine, { timeout: WAIT_MS });
    await expect(page.locator("#line")).not.toHaveText(SEALED_RECOGNITION_LINE);

    await page.reload({ waitUntil: "load" });

    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    await expect(page.locator("#line")).toHaveText(deepLine, { timeout: WAIT_MS });
  });
});
