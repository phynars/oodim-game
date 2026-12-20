import { expect, test, type Page } from "@playwright/test";

import { servedIoDialogue } from "../src/ioServedDialogue.js";
import { AFTERSIGN_JOB_ACCEPTED_JOB_IDS } from "../src/ioLoopCopy.js";
import {
  selectIoJobOffers,
  type PlayerMemory,
} from "../../packages/aftersign/src/computeOfferedJobs";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";
import { playRoute } from "./helpers/route";
import { nextJob, trustedCourierOffers } from "./helpers/routes";

// AFTERSIGN — every selected job answers through the served Io dialogue
// adapter (#3524). Each test plays real taps to a `packet-offered` beat,
// taps the rendered `#job-offer-<jobId>` button, and asserts the single
// `#jobTakeAckLine` paragraph carries
// `servedIoDialogue.jobAcceptedAcknowledgement(jobId)`. Together the tests
// tap all authored job IDs (checked against AFTERSIGN_JOB_ACCEPTED_JOB_IDS
// at the end), so a job that falls back to the generic line, or an adapter
// that drifts from what ships, reds here.

const WAIT_MS = 10_000;
const COLD_START_MS = 90_000;
const LONG_LOOP_MS = 200_000;

const tappedJobIds = new Set<string>();

interface GameWindow extends Window {
  __game?: {
    scene?: { ready?: boolean };
  };
}

async function waitForReady(page: Page): Promise<void> {
  await page.waitForFunction(
    () => (window as unknown as GameWindow).__game?.scene?.ready === true,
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

async function readLineTextContent(page: Page): Promise<string | null> {
  return await page.locator("#line").textContent();
}

async function startFresh(page: Page, slotPrefix: string): Promise<void> {
  const slot = `${slotPrefix}-${Date.now()}`;
  await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
  await waitForReady(page);
  await waitForBeat(page, "packet-offered");
}

// Tap the rendered offer and assert the one canonical acknowledgement the
// served adapter authors for that job, without touching `#line`.
async function tapOfferAndExpectAdapterAck(
  page: Page,
  jobId: string,
): Promise<void> {
  const offer = page.locator(`#job-offer-${jobId}`);
  await expect(
    offer,
    `#job-offer-${jobId} should render and be tappable`,
  ).toBeVisible({ timeout: WAIT_MS });
  const preTapLineText = await readLineTextContent(page);
  await offer.click();

  const expected = servedIoDialogue.jobAcceptedAcknowledgement(jobId);
  expect(
    expected,
    `${jobId} must have authored acknowledgement copy, not the generic fallback`,
  ).not.toBe(servedIoDialogue.jobAcceptedAcknowledgement("job-not-authored"));

  const ack = page.locator("#jobTakeAckLine");
  await expect(
    ack,
    "exactly one canonical accepted-job paragraph must be present after the offer tap",
  ).toHaveCount(1);
  await expect(ack).toBeVisible({ timeout: WAIT_MS });
  await expect(ack).toHaveAttribute("data-aftersign-job-take-ack", jobId);
  await expect(ack).toHaveText(expected);
  // A second acknowledgement would make the player-visible acceptance beat ambiguous.
  await expect(
    page.locator("#ioJobAcceptedLine"),
    "a second legacy acknowledgement must not be stamped beside the canonical one",
  ).toHaveCount(0);
  expect(
    await readLineTextContent(page),
    "#line belongs to the beat dialogue table; the acknowledgement must not overwrite it",
  ).toBe(preTapLineText);
  tappedJobIds.add(jobId);
}

async function sealPacket(page: Page): Promise<void> {
  await page.locator("#packetButton").click();
  await waitForBeat(page, "packet-choice");
}

// Same hold + 12px pull gesture as job-offer-debt-held-played.spec.ts:
// PacketIntentController commits OPENED through the real intent path.
async function openPacketByGesture(page: Page): Promise<void> {
  const packet = page.locator("#packetButton");
  await expect(packet).toBeVisible({ timeout: WAIT_MS });
  await page.evaluate(async () => {
    const node = document.querySelector<HTMLElement>("#packetButton");
    if (!node) throw new Error("#packetButton not found");
    const rect = node.getBoundingClientRect();
    const startX = rect.left + rect.width / 2;
    const startY = rect.top + rect.height / 2;
    const pullPx = 12;
    const holdMs = 900;
    const fire = (type: string, x: number, buttons: number) =>
      node.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerId: 1,
          button: 0,
          buttons,
          pointerType: "touch",
          isPrimary: true,
          clientX: x,
          clientY: startY,
        }),
      );
    fire("pointerdown", startX, 1);
    await new Promise((resolve) => setTimeout(resolve, Math.floor(holdMs / 2)));
    fire("pointermove", startX + pullPx, 1);
    await new Promise((resolve) =>
      setTimeout(resolve, holdMs - Math.floor(holdMs / 2)),
    );
    fire("pointerup", startX + pullPx, 0);
    node.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await waitForBeat(page, "packet-choice");
}

// From packet-choice: walk the route, deliver, return to Io, ask for the
// next job, and land on the next `packet-offered` beat.
async function deliverAndLoop(
  page: Page,
  route: "acknowledge-kiosk" | "skip-kiosk-acknowledge",
): Promise<void> {
  await tapChoice(page, route);
  await tapChoice(page, "deliver-packet");
  await returnToIoAfterDelivery(page);
  await waitForBeat(page, "io-return-recognition");
  await tapReturnReason(page, "blunt");
  await waitForBeat(page, "return-tone-choice");
  await tapChoice(page, "ask-for-next-job");
  await waitForBeat(page, "io-next-job");
  await tapChoice(page, "deliver-packet");
  await waitForBeat(page, "packet-offered");
}

test.describe("AFTERSIGN Io job-accepted acknowledgement through the served dialogue adapter (played)", () => {
  test.describe.configure({ mode: "serial" });
  // playRoute replays recorded steps with `locator.tap()` (helpers/route.ts),
  // which needs a touch-enabled context.
  test.use({ hasTouch: true });

  test("safe-default, then the completed set: each tapped offer restamps the adapter's acknowledgement", async ({
    page,
  }) => {
    test.setTimeout(COLD_START_MS);
    const slot = `io-job-accepted-completed-${Date.now()}`;
    await playRoute(
      page,
      `/aftersign/?slot=${slot}&player=e2e-${slot.slice(-6)}`,
      nextJob("blunt"),
    );
    await waitForReady(page);
    await waitForBeat(page, "io-next-job");
    await tapChoice(page, "deliver-packet");
    await waitForBeat(page, "packet-offered");
    // `nextJob("blunt")` includes the safe-delivery offer tap before this
    // route endpoint; its acknowledgement is not independently asserted here.

    const firstRunText =
      servedIoDialogue.jobAcceptedAcknowledgement("job-safe-delivery");

    const completed: PlayerMemory = { priorOutcome: "completed" };
    const completedIds = selectIoJobOffers(completed).map((o) => o.id);
    expect(completedIds).toEqual(["job-night-transfer", "job-signed-receipt"]);
    for (const jobId of completedIds) {
      await tapOfferAndExpectAdapterAck(page, jobId);
    }
    await expect(
      page.getByText(firstRunText, { exact: true }),
      "first-visit acknowledgement must NOT linger after the looped restamp",
    ).toHaveCount(0);
  });

  test("a sealed delivery with a skipped route: the guarded low-risk errand", async ({
    page,
  }) => {
    test.setTimeout(COLD_START_MS);
    await startFresh(page, "io-job-accepted-guarded");
    await tapOfferAndExpectAdapterAck(page, "job-safe-delivery");
    await sealPacket(page);
    await deliverAndLoop(page, "skip-kiosk-acknowledge");
    await tapOfferAndExpectAdapterAck(page, "job-low-risk-errand");
  });

  test("an opened delivery with a skipped route: the failed redemption route", async ({
    page,
  }) => {
    test.setTimeout(COLD_START_MS);
    await startFresh(page, "io-job-accepted-failed");
    await tapOfferAndExpectAdapterAck(page, "job-safe-delivery");
    await openPacketByGesture(page);
    await deliverAndLoop(page, "skip-kiosk-acknowledge");
    await tapOfferAndExpectAdapterAck(page, "job-redemption-route");
  });

  test("an opened delivery with an acknowledged route: the wax-debt repair run", async ({
    page,
  }) => {
    test.setTimeout(COLD_START_MS);
    await startFresh(page, "io-job-accepted-debt");
    await tapOfferAndExpectAdapterAck(page, "job-safe-delivery");
    await openPacketByGesture(page);
    await deliverAndLoop(page, "acknowledge-kiosk");
    await tapOfferAndExpectAdapterAck(page, "job-wax-debt-repair");
  });

  test.describe("from the recorded four-delivery route", () => {
    // Route steps tap like a phone (helpers/route.ts uses locator.tap).
    test.use({ hasTouch: true });

    test("four sealed acknowledged deliveries: both trusted-courier offers", async ({
      page,
    }) => {
      test.setTimeout(LONG_LOOP_MS);
      // Two and three sealed, acknowledged deliveries stay on the completed
      // set (PR #2890 F1); only the fourth in a row earns trusted-courier.
      // The four deliveries are a recorded route (CI plays them as taps); the
      // first test above taps and checks the safe, night-transfer and
      // signed-receipt acknowledgements itself.
      const slot = `io-job-accepted-trusted-${Date.now()}`;
      await playRoute(
        page,
        `/aftersign/?slot=${slot}&player=e2e-${slot.slice(-6)}`,
        trustedCourierOffers(),
      );
      await waitForReady(page);
      await waitForBeat(page, "packet-offered");
      for (const jobId of ["job-sealed-return", "job-private-ledger"]) {
        await tapOfferAndExpectAdapterAck(page, jobId);
      }
    });
  });

  test("every authored job ID was tapped and acknowledged above", () => {
    expect([...tappedJobIds].sort()).toEqual(
      [...AFTERSIGN_JOB_ACCEPTED_JOB_IDS].sort(),
    );
  });
});
