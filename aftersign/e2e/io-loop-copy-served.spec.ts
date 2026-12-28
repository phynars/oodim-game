import { expect, test, type Page } from "@playwright/test";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";
import { playRoute } from "./helpers/route";
import { nextJob } from "./helpers/routes";

type Outcome = "sealed" | "opened";
const WAIT_MS = 30_000;

async function waitForBeat(page: Page, beat: string): Promise<void> {
  await expect(page.locator(`[data-beat-id="${beat}"]`)).toBeVisible({ timeout: WAIT_MS });
}

async function tapChoice(page: Page, choice: string): Promise<void> {
  const control = page.locator(`button[data-choice-id="${choice}"]:not([disabled])`).first();
  await expect(control).toBeVisible({ timeout: WAIT_MS });
  await control.click();
}

async function choosePacketOutcome(page: Page, outcome: Outcome): Promise<void> {
  const packet = page.locator("#packetButton");
  await expect(packet).toBeVisible({ timeout: WAIT_MS });
  if (outcome === "sealed") {
    await packet.click();
    return;
  }
  const box = await packet.boundingBox();
  expect(box).not.toBeNull();
  const x = box!.x + box!.width / 2;
  const y = box!.y + box!.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  // allowed: opened-packet gesture is a timed press-and-hold; the hold duration is the input itself, not a state wait
  await page.waitForTimeout(450);
  await page.mouse.move(x + 12, y);
  // allowed: second half of the timed press-and-hold drag gesture (input duration, not a state wait)
  await page.waitForTimeout(450);
  await page.mouse.up();
}

// Plays to Io's next-job board. "View next jobs" (deliver-packet at
// io-next-job) is what mounts the board and its loop affordance; Io's red
// tag stays armed on the packet there until an offer is chosen (#3413).
async function playToLoopAffordance(
  page: Page,
  outcome: Outcome,
  returnReason: "kind" | "blunt" = "kind",
  tapLitStair = false,
): Promise<void> {
  // playRoute seeds the save under ?player= and ?slot=; a short id, as a
  // real player's is.
  const id = `il-${outcome}-${Date.now().toString(36)}`;
  const url = `/aftersign/?slot=${id}&player=${id}`;
  // #3458 (box-test-median #2346): a sealed packet with no lit-stair tap is
  // the recorded nextJob(reason) route (safe delivery, packet tapped sealed,
  // kiosk, deliver, Return to Io, reason, Ask for next job). In the box
  // playRoute seeds it from e1-next-job--<reason>.json; in CI and served mode
  // it plays every step. The taps this spec is about (View next jobs, the
  // loop affordance, the board) stay played below.
  if (outcome === "sealed" && !tapLitStair) {
    await playRoute(page, url, nextJob(returnReason));
    await tapChoice(page, "deliver-packet");
    await waitForBeat(page, "packet-offered");
    return;
  }
  await page.goto(url, { waitUntil: "load" });
  await waitForBeat(page, "packet-offered");
  await choosePacketOutcome(page, outcome);
  await waitForBeat(page, "packet-choice");
  if (tapLitStair) {
    const tray = page.locator("#routeRiskChoice");
    await expect(tray).toHaveAttribute("data-visible", "true", { timeout: WAIT_MS });
    const litStair = tray.locator('button[data-aftersign-tap-choice="take-the-long-way"]:not([disabled])');
    await expect(litStair).toBeVisible({ timeout: WAIT_MS });
    await litStair.tap();
    await expect(tray.locator("[data-aftersign-route-memory-confirmation]")).toContainText("Lit stair", { timeout: WAIT_MS });
  }
  await tapChoice(page, "acknowledge-kiosk");
  await tapChoice(page, "deliver-packet");
  await returnToIoAfterDelivery(page);
  await waitForBeat(page, "io-return-recognition");
  await expect(
    page.locator(`button[data-return-reason="${returnReason}"]`),
  ).toBeVisible({ timeout: WAIT_MS });
  await page.locator(`button[data-return-reason="${returnReason}"]`).click();
  await waitForBeat(page, "return-tone-choice");
  await tapChoice(page, "ask-for-next-job");
  await waitForBeat(page, "io-next-job");
  await tapChoice(page, "deliver-packet");
  await waitForBeat(page, "packet-offered");
}

test.describe("AFTERSIGN Io loop copy is served and player-driven (#2688)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  // PR #2704 review F1 — first run (no delivery-outcome fact yet): the
  // affordance renders with outcome "pending" and ioOfferCopyFor(null)'s
  // FIRST_RUN bundle. Tap the visible control and pin the return line.
  test("first-run (no packet outcome) shows the first-run loop label and return line after a visible tap", async ({ page }) => {
    await page.goto(`/aftersign/?slot=io-loop-copy-first-run-${Date.now()}`, { waitUntil: "load" });
    await waitForBeat(page, "packet-offered");
    const offerHeading = page.locator('[data-aftersign-io-offer-heading="true"]');
    await expect(offerHeading).toBeVisible({ timeout: WAIT_MS });
    await expect(offerHeading).toHaveText("One clean job. Start there.");
    const affordance = page.locator("#ioLoopAffordance");
    await expect(affordance).toHaveAttribute("data-aftersign-io-loop-outcome", "pending");
    const button = affordance.getByRole("button", { name: "Take the safe job" });
    await expect(button).toBeVisible({ timeout: WAIT_MS });
    await button.click();
    await expect(
      affordance.getByText("Bring it back sealed. We can talk when you're through.", { exact: true }),
    ).toBeVisible({ timeout: WAIT_MS });
  });

  // #2703 — heading, label and return line now come from ONE authoritative
  // bundle (aftersign/src/ioLoopCopy.js `ioOfferCopyFor`). Pin all three on
  // the served page so a drift between heading and job copy fails here.
  for (const [outcome, heading, label, line] of [
    [
      "sealed",
      "You kept the seal. Take the next job.",
      "Take the next job",
      "You kept the seal. I have another quiet route for you.",
    ],
    [
      "opened",
      "You opened it. The work narrows.",
      "Take the careful job",
      "You opened it. This one stays in sight until you return.",
    ],
  ] as const) {
    test(`${outcome} packet shows its Io offer heading, loop label and return line after a visible tap`, async ({ page }) => {
      await playToLoopAffordance(page, outcome);
      const offerHeading = page.locator('[data-aftersign-io-offer-heading="true"]');
      await expect(offerHeading).toBeVisible({ timeout: WAIT_MS });
      await expect(offerHeading).toHaveText(heading);
      const affordance = page.locator("#ioLoopAffordance");
      await expect(affordance).toHaveAttribute("data-aftersign-io-loop-outcome", outcome);
      const button = affordance.getByRole("button", { name: label });
      await expect(button).toBeVisible({ timeout: WAIT_MS });
      await button.click();
      await expect(affordance.getByText(line, { exact: true })).toBeVisible({ timeout: WAIT_MS });
    });
  }

  // #3413 — Blunt return → Ask for next job → View next jobs → Take another
  // safe job → Deliver packet. The board is built from the player's memory,
  // so its first offer is not always the ledger: the packet and the
  // delivered line must name whichever offer the safe-job tap selected,
  // never the armed red tag.
  test("taking another safe job on the board delivers the offered job, not the armed red tag (#3413)", async ({ page }) => {
    await playToLoopAffordance(page, "sealed", "blunt");
    const packet = page.locator("#packetButton");
    // Precondition: Io's handoff armed the red tag on the board's packet.
    await expect(packet).toHaveAttribute("data-packet-job", "red-tag");

    const firstOffer = page.locator("#offeredJobs button[data-offered-job-id]").first();
    await expect(firstOffer).toBeVisible({ timeout: WAIT_MS });
    const offerId = await firstOffer.getAttribute("data-offered-job-id");
    const expected = {
      "job-low-risk-errand": { job: "ledger", label: "Ledger", action: "Deliver ledger", done: "Done. Ledger delivered" },
      "job-night-transfer": { job: "night-transfer", label: "Night transfer", action: "Deliver night transfer", done: "Done. Night transfer delivered" },
      "job-signed-receipt": { job: "signed-receipt", label: "Signed receipt", action: "Deliver signed receipt", done: "Done. Signed receipt delivered" },
    }[offerId ?? ""];
    expect(expected, `mapped delivery for board offer ${offerId}`).toBeDefined();

    const affordance = page.locator("#ioLoopAffordance");
    const safeJob = affordance.getByRole("button", { name: "Take the next job" });
    await expect(safeJob).toBeVisible({ timeout: WAIT_MS });
    await safeJob.tap();

    await expect(firstOffer).toHaveAttribute("aria-pressed", "true");
    await expect(packet).toHaveAttribute("data-packet-job", expected!.job);
    await expect(packet).toHaveText(expected!.label);
    await expect(
      affordance.getByText("You kept the seal. I have another quiet route for you.", { exact: true }),
    ).toBeVisible({ timeout: WAIT_MS });
    await expect(page.locator("#offeredJobs")).not.toContainText("Red tag — Saint Orra");

    await packet.tap();
    await waitForBeat(page, "packet-choice");
    await expect(page.locator("#deliverButton")).toHaveText(expected!.action);
    await tapChoice(page, "deliver-packet");
    await waitForBeat(page, "packet-delivered");
    const line = page.locator("#line");
    await expect(line).toContainText(expected!.done, { timeout: WAIT_MS });
    await expect(line).not.toContainText("Red tag delivered to Saint Orra");
  });

  // #3718: after "Take the next job" a phone player can tap the delivery
  // control straight away, before opening the packet. That control must
  // already name the board job the player took, never the generic
  // "Deliver packet" while Io and the receipt talk about a ledger.
  test("the delivery control names the taken board job before the packet is opened (#3718)", async ({ page }) => {
    await playToLoopAffordance(page, "sealed", "blunt");
    const firstOffer = page.locator("#offeredJobs button[data-offered-job-id]").first();
    await expect(firstOffer).toBeVisible({ timeout: WAIT_MS });
    const offerId = await firstOffer.getAttribute("data-offered-job-id");
    const action = {
      "job-low-risk-errand": "Deliver ledger",
      "job-night-transfer": "Deliver night transfer",
      "job-signed-receipt": "Deliver signed receipt",
    }[offerId ?? ""];
    expect(action, `mapped delivery for board offer ${offerId}`).toBeDefined();

    const safeJob = page.locator("#ioLoopAffordance").getByRole("button", { name: "Take the next job" });
    await expect(safeJob).toBeVisible({ timeout: WAIT_MS });
    await safeJob.tap();
    await expect(firstOffer).toHaveAttribute("aria-pressed", "true");

    const deliver = page.locator("#deliverButton");
    await expect(deliver).toBeVisible({ timeout: WAIT_MS });
    await expect(deliver).toHaveText(action!);
  });

  // #3349 — a first run on the lit stair must not narrate the second,
  // fork-less job: Io names the job delivered, never "You chose the lit stair".
  test("a second job after the lit stair speaks its own delivered line, not the first route (#3349)", async ({ page }) => {
    await playToLoopAffordance(page, "sealed", "blunt", true);
    const packet = page.locator("#packetButton");
    const firstOffer = page.locator("#offeredJobs button[data-offered-job-id]").first();
    await expect(firstOffer).toBeVisible({ timeout: WAIT_MS });
    const offerId = await firstOffer.getAttribute("data-offered-job-id");
    const done = {
      "job-low-risk-errand": "Done. Ledger delivered",
      "job-night-transfer": "Done. Night transfer delivered",
      "job-signed-receipt": "Done. Signed receipt delivered",
    }[offerId ?? ""];
    expect(done, `mapped delivery for board offer ${offerId}`).toBeDefined();

    const safeJob = page.locator("#ioLoopAffordance").getByRole("button", { name: "Take the next job" });
    await expect(safeJob).toBeVisible({ timeout: WAIT_MS });
    await safeJob.tap();
    await expect(firstOffer).toHaveAttribute("aria-pressed", "true");

    await packet.tap();
    await waitForBeat(page, "packet-choice");
    await tapChoice(page, "deliver-packet");
    await waitForBeat(page, "packet-delivered");
    const line = page.locator("#line");
    await expect(line).toContainText(done!, { timeout: WAIT_MS });
    await expect(line).not.toContainText(/lit stair/i);
  });

});
