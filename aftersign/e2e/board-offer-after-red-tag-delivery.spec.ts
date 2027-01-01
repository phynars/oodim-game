import { expect, test, type Page } from "@playwright/test";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

// AFTERSIGN — #3605: after the red tag has been delivered, asking for the
// next job and picking a board offer must NOT execute as the red tag.
//
// Playtest repro (daily played run, #3605):
//   packet-offered → blue delivery → blunt return → ask-for-next-job →
//   red-tag packet → deliver red tag → blunt return →
//   ask-for-next-job (no "Take the second packet" tap) → view-next-jobs →
//   Deliver packet
//
// Before the fix, this last Deliver stamped
//   "Done. Red tag delivered to Saint Orra..."
// — replaying the already-completed job instead of the newly-picked
// board offer. Three bugs made that happen together:
//
//  1. choice-orchestrator `ask-for-next-job` re-armed red-tag on every
//     entry, even when `state.delivery.id` already read "red-tag" from
//     the just-finished delivery.
//  2. presentation-orchestrator's job-offer tap only swapped an
//     unaccepted red tag; an accepted-and-delivered red tag kept its
//     delivery id because `redTagAccepted === true`.
//  3. persistence-orchestrator's `resetSliceSave` left the module-scoped
//     `aftersignVerticalSlice.redTagDeliveredToThirdNpc` flag alive, so
//     after Start fresh the next run still saw a prior delivery.
//
// This spec locks the two live paths that regress visibly:
//   a) Issue's own path — red tag merely armed via Io's handoff, then
//      delivered without "Take the second packet". `secondPacketHandoffAccepted`
//      is the only durable mark; ask-for-next-job must disarm it, and
//      the board offer must NOT execute the red tag.
//   b) Durable-acceptance path — "Take the second packet" was tapped
//      before the red-tag delivery, so `redTagAccepted === true`. A board
//      pick before delivery keeps the accepted red tag armed; after its
//      delivery Io moves on to the Bell Archive, not a job board that
//      could replay the delivered tag.

const PHONE_VIEWPORT = { width: 390, height: 844 } as const;
const WAIT_MS = 15_000;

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

// Walk a fresh slot from boot to `io-next-job` with Io's red-tag
// handoff armed. Mirrors `aftersign-red-tag-recipient-served.spec.ts`.
async function reachNextJobFromBoot(page: Page): Promise<void> {
  await waitForBeat(page, "packet-offered");
  await page.locator("#packetButton").tap();
  await waitForBeat(page, "packet-choice");

  const acknowledge = page.locator(
    'button[data-choice-id="acknowledge-kiosk"]',
  );
  await expect(acknowledge).toHaveText("I listened");
  await acknowledge.tap();

  await tapChoice(page, "deliver-packet");
  await returnToIoAfterDelivery(page);
  await waitForBeat(page, "io-return-recognition");

  await page
    .locator('button[data-return-reason="blunt"]:not([disabled])')
    .tap();
  await waitForBeat(page, "return-tone-choice");

  await tapChoice(page, "ask-for-next-job");
  await waitForBeat(page, "io-next-job");
}

test.describe("AFTERSIGN — board offer after a completed red-tag delivery (#3605)", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  test("music control switches from enable to mute after a player tap", async ({ page }) => {
    const slot = `presentation-music-control-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    await waitForReady(page);

    const enableMusic = page.getByRole("button", { name: "Enable music" });
    await expect(enableMusic).toBeVisible();
    await enableMusic.tap();
    await expect(page.getByRole("button", { name: "Mute music" })).toBeVisible();
  });

  test("armed-only red tag: board offer after delivery does not replay the red tag", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const slot = `board-after-red-tag-armed-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    await waitForReady(page);

    // Round 1 — blue delivery, armed red-tag handoff.
    await reachNextJobFromBoot(page);

    const packetButton = page.locator("#packetButton");
    await expect(packetButton).toHaveAttribute("data-packet-job", "red-tag");

    // Round 2 — do NOT tap "Take the second packet". Deliver the armed
    // red tag directly, so `redTagAccepted` stays false and only
    // `secondPacketHandoffAccepted` is durable.
    await packetButton.tap();
    await waitForBeat(page, "packet-choice");
    await tapChoice(page, "acknowledge-kiosk");

    const redTagDelivery = page.locator(
      'button[data-choice-id="deliver-packet"]:not([disabled])',
    );
    await expect(redTagDelivery).toContainText("Deliver red tag");
    await redTagDelivery.tap();

    // The delivery line is shown at packet-delivered; Io's recognition
    // line that follows replaces it.
    await waitForBeat(page, "packet-delivered");
    await expect(page.locator("#line")).toContainText(
      "Red tag delivered to Saint Orra",
    );
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");

    // Round 3 — the regression path.
    await page
      .locator('button[data-return-reason="blunt"]:not([disabled])')
      .tap();
    await waitForBeat(page, "return-tone-choice");

    // The playtest tapped "Ask what changed" then "View next jobs".
    // The shipped surface routes both acks through `ask-for-next-job`,
    // which is the handler whose re-arming bug this spec locks.
    await tapChoice(page, "ask-for-next-job");
    await waitForBeat(page, "io-next-job");

    // A delivered red tag must not be re-offered through Io's optional
    // acknowledgement controls. These are the exact visible controls and
    // copy reported by the player; before the fix both remained present.
    await expect(
      page.locator('button[data-choice-id="accept-second-packet"]'),
    ).toHaveCount(0);
    await expect(page.getByText("Take the red tag to Saint Orra", { exact: false })).toHaveCount(0);

    // Fix (1): ask-for-next-job must NOT re-arm the delivered red tag.
    // Both the delivery id and the packet button recover blue-packet.
    await expect(packetButton).toHaveAttribute(
      "data-packet-job",
      "blue-packet",
    );

    // Fix (2): the board offer tap must take, not re-execute the red tag.
    await page.locator("#deliverButton").tap();
    await waitForBeat(page, "packet-offered");
    // The post-red-tag board offers Night transfer / Signed receipt.
    const safeDelivery = page.locator("#job-offer-job-signed-receipt");
    await expect(safeDelivery).toBeVisible();
    await safeDelivery.tap();

    // Picking the offer swaps delivery to the job's packet, not red-tag.
    await expect(packetButton).toHaveAttribute(
      "data-packet-job",
      "blue-packet",
    );

    // Complete that board-chosen delivery and prove the acknowledgment
    // line names the newly-picked job — not the already-completed red tag.
    await packetButton.tap();
    await waitForBeat(page, "packet-choice");
    await tapChoice(page, "acknowledge-kiosk");
    await tapChoice(page, "deliver-packet");
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    await expect(page.locator("#line")).not.toContainText(
      "Red tag delivered to Saint Orra",
    );
  });

  test("durably accepted red tag: board pick keeps it armed, delivery leads to the Bell Archive not the board", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const slot = `board-after-red-tag-accepted-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    await waitForReady(page);

    await reachNextJobFromBoot(page);

    // The explicit "Take the second packet" tap is the ONLY input that
    // sets `state.player.redTagAccepted = true` (choice-orchestrator
    // `accept-second-packet`). Taking this branch here is what the
    // review on #3606 demanded this spec cover: it exercises the
    // `redTagAccepted === true || redTagAlreadyDelivered` guard in
    // presentation-orchestrator's job-offer handler (accepted, undelivered:
    // the red tag stays armed).
    await tapChoice(page, "accept-second-packet");

    const packetButton = page.locator("#packetButton");
    await expect(packetButton).toHaveAttribute("data-packet-job", "red-tag");

    // Deliver the accepted red tag.
    await page.locator("#deliverButton").tap();
    await waitForBeat(page, "packet-offered");
    const nightTransfer = page.locator("#job-offer-job-night-transfer");
    await expect(nightTransfer).toBeVisible();
    await nightTransfer.tap();
    await packetButton.tap();
    await waitForBeat(page, "packet-choice");
    await tapChoice(page, "acknowledge-kiosk");

    const thirdRecipientDelivery = page.locator(
      'button[data-choice-id="deliver-packet"][data-red-tag-delivery-target="third-npc"]:not([disabled])',
    );
    await expect(thirdRecipientDelivery).toHaveText(
      "Deliver red tag to Saint Orra",
    );
    await thirdRecipientDelivery.tap();

    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    await expect(page.locator("#line")).toContainText(
      "Night transfer reached Saint Orra",
    );

    // Durable-acceptance path: with `redTagAccepted === true` the board
    // pick above (Night transfer) kept the red tag armed — the delivery
    // button still targeted Saint Orra. Once delivered, the accepted red
    // tag does not loop back to a job board: Io's next step is the Bell
    // Archive payback, so no board offer can re-execute the delivered tag.
    await expect(
      page.locator(
        'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])',
      ),
    ).toBeVisible({ timeout: WAIT_MS });
    await expect(page.locator("#deliverButton")).not.toHaveText(
      "Deliver red tag to Saint Orra",
    );
  });
});
