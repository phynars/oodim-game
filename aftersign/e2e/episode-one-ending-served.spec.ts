import { expect, test, type Page, type Locator } from "@playwright/test";

import { playRoute } from "./helpers/route";
import { playToDoor } from "./helpers/playToDoor";
import { nextJob } from "./helpers/routes";
import { performPacketGesture } from "./helpers/packetGesture";
import { recordSaveRequests, waitForLandedClear } from "./helpers/saveRequests";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

// AFTERSIGN M3-E1 (#2261) — Episode 1 ending beats A/B must be
// REACHABLE through the real served funnel at 390×844 and each path
// must stamp a distinct `data-ending-id` AND a distinct Io closing
// line pinned to a concrete prior action (never a false memory).
//
// Soren's REQUEST_CHANGES on PR #2265 iter-4 blocked the merge on
// three specific gaps in the first draft of this spec, each fixed
// below:
//
//   • AI008 — "the spec expected a visible `open-packet` button; the
//     served page has no such button, opening the packet is a
//     hold-and-pull on `#packetButton`". The dispatch-only choice
//     ids `open-packet` / `keep-packet-sealed` are NEVER stamped on
//     a rendered control — they live only inside `choose()` in
//     aftersign/main.js (see `aftersign/e2e/helpers/packetGesture.ts`
//     for the full note). This revision uses the shared
//     `performPacketGesture` helper for BOTH paths: a plain click on
//     `#packetButton` for SEALED, and a hold+pull for OPENED (pull=12
//     sits inside (OPEN_PULL_MIN_PX=10, DRIFT_CANCEL_PX=14], hold=900
//     ms clears HOLD_TO_OPEN_MS=450). Same gesture every played
//     ending spec uses today — one implementation, no drift.
//
//   • AI008 — "the real funnel runs through the return-tone choice
//     (`button[data-return-reason]`); the spec never taps it". Fixed:
//     after `return-to-io` auto-advances into `io-return-recognition`
//     we tap `button[data-return-reason="kind"]` — the real tap that
//     commits the posture (per
//     `aftersign/e2e/return-to-io-no-false-blunt.spec.ts`, the
//     canonical played proof of the return-tone surface).
//
//   • AI001 — "substring text fallbacks on `"open"` / `"return"` /
//     `"deliver"` can commit the wrong beat". Fixed: ALL text
//     fallbacks are gone. Every tap below targets either a stable
//     DOM id (`#packetButton`) or an exact `data-choice-id` /
//     `data-return-reason` attribute selector. No `hasText` match
//     anywhere in this file.
//
// Orra vigil beat (`light-vigil`):
//
//   • `light-vigil` / `spare-vigil` ARE rendered buttons as of this
//     PR — `#lightVigilButton` + `#spareVigilButton` inside the new
//     `#vigilChoice` tray (aftersign/index.html). The tray appears
//     at the `io-next-job` beat whether or not the red tag has been
//     accepted (#2577). The shipped document-level delegate in
//     `aftersign/src/vigilChoiceController.js` routes a click on either button through
//     the canonical `choose()` seam the input adapter would land
//     on for a rendered tap — no runtime branch is bypassed.
//     Fixes Soren's iter-5 AI007 blocker on PR #2265 ("the ending
//     can only be committed through a harness call, not by a
//     player").
//   • The vigil tray's visibility is gated on
//     `isNextJobBeat && !endingId` (aftersign/main.js renderText).
//     There is NO `meet-orra` prerequisite and, since #2577, no
//     acceptance prerequisite. The ending's red-tag axis reads
//     `player.redTagAccepted`: the visible `accept-second-packet` tap and
//     the visible `light-vigil` tap each establish that fact for their
//     respective player commitments. The spec therefore taps straight from
//     the handoff into `#lightVigilButton`; no dispatch of `meet-orra` through the
//     harness input seam is required or performed (fixes Soren's
//     iter-6 blocker on PR #2265: the played-acceptance guard
//     `playedAcceptanceNoHarnessInput.test.ts` forbids any
//     `window.__game.input.*` reference in a `*-served*.spec.ts`,
//     and this file now has none).
//   • AI001 (iter-5 same review): the ending commit in `choose()`
//     is gated on `choiceId === "light-vigil"`, so a `spare-vigil`
//     run mints Orra's memory fact but does NOT stamp
//     `state.story.endingId` or render the ending card. The
//     `flagship-surface-contract.spec.ts:934` loop that drives
//     both vigil actions is therefore unchanged for the sibling
//     invariants and no longer piggy-backs on the ending commit.
//
// Rendered-DOM funnel (both paths; only step 1 diverges):
//   #packetButton  (click or hold+pull)   → packet-choice
//   button[data-choice-id=
//     "acknowledge-kiosk"]                → still packet-choice
//   button[data-choice-id="deliver-packet"] → packet-delivered
//   (auto-advance ~1180ms)                 → io-return-recognition
//   button[data-return-reason="kind"]      → return-tone-choice
//   button[data-choice-id=
//     "ask-for-next-job"]                 → io-next-job
//   button[data-choice-id=
//     "accept-second-packet"]             → ARMS red tag
//                                           (state.delivery.id="red-tag")
//                                           → vigil tray renders
//   button#lightVigilButton
//     ([data-choice-id="light-vigil"])    → ENDING committed (tap)
//
// Both paths accept the second packet so the funnel diverges ONLY
// at step 1 (the packet gesture). On the OPENED path this is also
// the P1 false-memory check: the run DID carry the red tag, so a
// resolver that cited the tag would speak a false memory. After
// this PR the opened-packet cause wins and Io cites the packet,
// never the tag.

const WAIT_MS = 60_000;
const COLD_START_MS = 90_000;
const CLICK_MS = WAIT_MS;
const PHONE_VIEWPORT = { width: 390, height: 844 } as const;

type EndingSnapshot = {
  endingId: string | null;
  endingCause: string | null;
};

async function waitForVersion(page: Page): Promise<void> {
  await page.waitForFunction(
    () => (window as unknown as { __game?: { version?: number } }).__game?.version === 1,
    undefined,
    { timeout: WAIT_MS },
  );
}

async function waitForBeat(page: Page, beatId: string): Promise<Locator> {
  const beatNode = page.locator(`[data-beat-id="${beatId}"]`);
  await expect(
    beatNode,
    `story should reach beat "${beatId}"`,
  ).toBeVisible({ timeout: WAIT_MS });
  return beatNode;
}

/**
 * Tap a rendered choice button by its exact `data-choice-id`.
 *
 * Soren's AI001 call-out on iter-4: substring text fallbacks can
 * match the wrong button (`hasText: "return"` matches "return next
 * session", "Return to Io", "returned the packet"…). This helper
 * targets ONLY the attribute selector, with no text fallback — a
 * missing button fails loudly instead of silently clicking an
 * unrelated control.
 *
 * No harness-idle wait after the click: the played-acceptance
 * guard forbids any `window.__game.input.*` reference in a
 * `*-served*.spec.ts`, and each caller follows the tap with a
 * `waitForBeat(...)` or another `tapChoice(...)` whose
 * `toBeVisible({ timeout: WAIT_MS })` already polls the DOM for
 * the next beat's control — functionally the same settle wait,
 * via the visible surface.
 */
async function tapChoice(page: Page, choiceId: string): Promise<void> {
  const button = page
    .locator(`button[data-choice-id="${choiceId}"]:not([disabled])`)
    .first();
  await expect(
    button,
    `visible button[data-choice-id="${choiceId}"] must be present and enabled`,
  ).toBeVisible({ timeout: WAIT_MS });
  await button.click();
}

async function expectVigilChoicesReachableOnPhone(page: Page): Promise<void> {
  const opener = page.locator("#openVigilChoiceButton");
  await expect(opener, "next-job offers one visible path to Saint Orra's vigil").toBeVisible({ timeout: WAIT_MS });
  for (const id of ["meetOrraButton", "lightVigilButton", "spareVigilButton"]) {
    await expect(page.locator(`#${id}`), `${id} must stay hidden until the vigil opener is tapped`).toBeHidden();
  }
  await opener.click();
  for (const id of ["meetOrraButton", "lightVigilButton", "spareVigilButton"]) {
    const button = page.locator(`#${id}`);
    await expect(button, `${id} must be visible in the phone viewport`).toBeVisible({ timeout: WAIT_MS });
    // #2976: the tray is in flow inside the scrollable panel (#2800);
    // a player reaches it by scrolling the panel, as this does.
    await button.scrollIntoViewIfNeeded();
    await expect(button, `${id} must not be cut off below the phone viewport`).toBeInViewport();
    const box = await button.boundingBox();
    expect(box, `${id} must have a rendered phone bounding box`).not.toBeNull();
    expect(box!.y + box!.height, `${id} must fit wholly above the phone bottom`).toBeLessThanOrEqual(
      PHONE_VIEWPORT.height,
    );
  }

  // #2976: the tray must sit below the controls strip, never over it, so
  // it cannot intercept the packet-loop taps that share io-next-job.
  const vigilBox = await page.locator("#vigilChoice").boundingBox();
  const controlsBox = await page.locator(".controls").boundingBox();
  expect(vigilBox, "vigil tray must render").not.toBeNull();
  expect(controlsBox, "controls strip must render").not.toBeNull();
  expect(
    vigilBox!.y,
    "vigil choices must not overlap the controls strip",
  ).toBeGreaterThanOrEqual(controlsBox!.y + controlsBox!.height);
}

/**
 * Tap the return-tone posture button by `data-return-reason`.
 *
 * The three recognition-beat tone buttons (kind / evasive / blunt)
 * share a reused DOM node that round-robins through the labels; the
 * attribute selector is the stable surface (per
 * `aftersign/e2e/return-to-io-no-false-blunt.spec.ts` and
 * `apps/web/src/aftersign/mContinueVisibleButtons.contract.test.ts`).
 */
async function tapReturnTone(
  page: Page,
  reason: "kind" | "evasive" | "blunt",
): Promise<void> {
  const button = page
    .locator(`button[data-return-reason="${reason}"]:not([disabled])`)
    .first();
  await expect(
    button,
    `return-tone button[data-return-reason="${reason}"] must be visible at io-return-recognition`,
  ).toBeVisible({ timeout: WAIT_MS });
  await button.click({ timeout: CLICK_MS });
}

async function readEndingSnapshot(page: Page): Promise<EndingSnapshot> {
  return page.evaluate(() => {
    const story = (window as unknown as {
      __game?: { story?: { endingId?: string | null; endingCause?: string | null } };
    }).__game?.story;
    return {
      endingId: story?.endingId ?? null,
      endingCause: story?.endingCause ?? null,
    };
  });
}

async function waitForEndingPublished(page: Page): Promise<void> {
  // The ending card MUST render from the funnel above. If no path
  // committed the ending, this fails loudly — the whole point of a
  // played spec.
  await expect(
    page.locator("#episodeOneEnding [data-ending-id]").first(),
    "episode-one ending card must render under #episodeOneEnding",
  ).toBeVisible({ timeout: WAIT_MS });
  await page.waitForFunction(
    () =>
      Boolean(
        (window as unknown as {
          __game?: { story?: { endingId?: string | null } };
        }).__game?.story?.endingId,
      ),
    undefined,
    { timeout: WAIT_MS },
  );
}

async function readEndingCard(page: Page): Promise<Locator> {
  const card = page.locator("#episodeOneEnding [data-ending-id]").first();
  await expect(card, "episode-one ending card must be present under #episodeOneEnding").toBeVisible({
    timeout: WAIT_MS,
  });
  return card;
}

async function expectEndingOnlyControls(page: Page): Promise<void> {
  // The player reaches this state by tapping #lightVigilButton. Terminal
  // UI must not leave any story-advancing control touchable or visible.
  // #deliverButton is the control #2568 names ("Deliver next packet");
  // Assert it exists in the DOM AND is hidden, so a renamed or removed
  // node cannot make the loop below pass vacuously.
  await expect(page.locator('#deliverButton')).toHaveCount(1);
  await expect(page.locator('#deliverButton'), '#deliverButton must not be visible after the ending').toBeHidden();
  for (const selector of [
    '#packetButton',
    '#deliverButton',
    '#acknowledgeRouteButton',
    '#skipRouteButton',
    '#routeChoice button',
    '#vigilChoice button',
    '#offeredJobs button',
    '#orraPaybackAction',
    '#returnToOrra',
  ]) {
    for (const control of await page.locator(selector).all()) {
      await expect(control, `${selector} must not be visible after the ending`).toBeHidden();
    }
  }
  const endingCard = page.locator('#episodeOneEnding [data-ending-id]');
  await expect(endingCard).toBeVisible();
  const cardBox = await endingCard.boundingBox();
  expect(cardBox, "ending card must occupy a visible phone-sized region").not.toBeNull();
  if (cardBox) {
    expect(cardBox.x).toBeGreaterThanOrEqual(0);
    expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(PHONE_VIEWPORT.width);
    expect(cardBox.y).toBeGreaterThanOrEqual(0);
    expect(cardBox.y + cardBox.height).toBeLessThanOrEqual(PHONE_VIEWPORT.height);
  }
  await expect(page.locator('#resetButton')).toBeVisible();
  await expect(page.locator('#soundButton')).toBeVisible();
}

/**
 * Play the full funnel to the Episode 1 ending.
 *
 * Every step is a REAL event on a rendered DOM node — no harness
 * input dispatch anywhere. The `tapChoiceIfPresent` seam Soren
 * blocked on iter-4 is gone, and the `meet-orra` harness dispatch
 * Soren blocked on iter-6 is gone too. A missed `light-vigil`
 * leaves `endingId` null and `waitForEndingPublished` below fails
 * loudly.
 */
async function runToEnding(
  page: Page,
  outcome: "sealed" | "opened",
  acceptRedTag = true,
  secondPacketChoice: "accept-second-packet" | "ask-what-changed" = "accept-second-packet",
  // #3100: lighting the vigil is itself the visible acceptance of the red
  // tag, so a run that must end with the tag withheld spares the vigil.
  vigilChoice: "light-vigil" | "spare-vigil" = acceptRedTag ? "light-vigil" : "spare-vigil",
): Promise<{ x: number; y: number }> {
  await waitForBeat(page, "packet-offered");
  await performPacketGesture(page, outcome);

  await waitForBeat(page, "packet-choice");
  await tapChoice(page, "acknowledge-kiosk");
  await tapChoice(page, "deliver-packet");

  await waitForBeat(page, "packet-delivered");
  await returnToIoAfterDelivery(page);
  await waitForBeat(page, "io-return-recognition");

  await tapReturnTone(page, "kind");
  await waitForBeat(page, "return-tone-choice");

  await tapChoice(page, "ask-for-next-job");
  await waitForBeat(page, "io-next-job");

  // Arm the red tag on BOTH paths. For TRUE this is load-bearing
  // (the resolver's sealed-AND-tagged axis). For OPENED it stress-
  // tests the false-memory P1: the player DID carry the red tag,
  // so a resolver that cited the tag would speak a false memory;
  // after this PR the opened-packet cause wins and Io cites the
  // packet, not the tag. The branch that writes
  // `state.delivery = { id: "red-tag", outcome: "unknown" }` lives
  // in aftersign/main.js's `choose()` under this choice id — the
  // same hunk this PR's diff comments on.
  if (acceptRedTag) {
    await tapChoice(page, secondPacketChoice);
  } else {
    await expect(
      page.locator('button[data-choice-id="accept-second-packet"]'),
      "the unaccepted red-tag offer must be visibly available",
    ).toBeVisible({ timeout: WAIT_MS });
  }

  // Record where the player saw the next-job control before the vigil tray
  // opened: opening it (#3537) scrolls that control up under the fixed top
  // controls, where a tap would hit Release notes instead.
  const oldNextJobBox = await page.locator("#deliverButton").boundingBox();
  expect(oldNextJobBox).not.toBeNull();
  if (!oldNextJobBox) {
    throw new Error("Deliver next packet must have a phone-tappable location before the ending");
  }

  await expectVigilChoicesReachableOnPhone(page);

  // Vigil tap. Since #2577 the vigil tray is visible at `io-next-job`
  // whether or not the tag was accepted; the ending reads only
  // `player.redTagAccepted`, set by the accept tap above. No `meet-orra`
  // prerequisite exists in the shipped renderText() gate (see
  // aftersign/main.js:2464-2472), so the funnel skips straight
  // from the handoff tap to the vigil button. The click lands
  // on the shipped document-level delegate which routes through
  // the canonical `choose()` seam — the SAME path a rendered
  // tap would hit, so no runtime branch is bypassed. This is
  // the step that stamps `state.story.endingId` and renders
  // the ending card.
  const vigilControl = page.locator(`button[data-choice-id="${vigilChoice}"]:not([disabled])`);
  await expect(vigilControl, "the visible vigil control must accept the player's tap").toBeVisible({
    timeout: WAIT_MS,
  });
  await page.locator(vigilChoice === "light-vigil" ? "#lightVigilButton" : "#spareVigilButton").click();

  await waitForEndingPublished(page);
  return {
    x: oldNextJobBox.x + oldNextJobBox.width / 2,
    y: oldNextJobBox.y + oldNextJobBox.height / 2,
  };
}

test.use({ hasTouch: true });

test("taking the second packet visibly confirms acceptance while leaving its next steps reachable (#3222)", async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize(PHONE_VIEWPORT);
  const id = `take-second-packet-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  await playRoute(page, `/aftersign/?slot=${id}&player=${id}`, nextJob("kind"));
  await waitForVersion(page);
  await waitForBeat(page, "io-next-job");

  await tapChoice(page, "accept-second-packet");

  // The handoff pre-labels the packet, so acceptance must retain an explicit
  // receipt alongside the next steps, not merely retire the tapped control.
  await expect(page.locator('button[data-choice-id="accept-second-packet"]')).toBeHidden();
  const acceptance = page.locator(
    '[data-aftersign-io-second-packet-pointer="accept-second-packet"]',
  );
  await expect(acceptance).toHaveCount(1);
  await expect(acceptance).toBeVisible();
  await expect(acceptance).toHaveText(
    "Accepted. Second packet is yours. Deliver it to Saint Orra.",
  );
  // The receipt remains on-screen while the next-job controls are still
  // available; this proves the acknowledgement survives the active handoff.
  await expect(page.locator("#deliverButton")).toBeVisible();
  await expect(acceptance).toBeVisible();
  await expect(page.locator('button[data-choice-id="light-vigil"]')).toBeHidden();
  await page.locator("#openVigilChoiceButton").click();
  await expect(page.locator('button[data-choice-id="light-vigil"]')).toBeVisible();
});

test("asking what changed retires that button but keeps the red tag takeable (#2981)", async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize(PHONE_VIEWPORT);
  const id = `ask-what-changed-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  await playRoute(page, `/aftersign/?slot=${id}&player=${id}`, nextJob("kind"));
  await waitForVersion(page);
  await waitForBeat(page, "io-next-job");
  await tapChoice(page, "ask-what-changed");

  await expect(page.locator("#deliverButton")).toBeVisible({ timeout: WAIT_MS });
  // The answered question is spent: tapping it again would only repeat Io.
  await expect(page.locator('button[data-choice-id="ask-what-changed"]')).toBeHidden();
  // Asking must not cost the player the red tag.
  const take = page.locator('button[data-choice-id="accept-second-packet"]');
  await expect(take).toBeVisible();
  await expect(take).toBeEnabled();
  // The vigil remains reachable after asking, but the ending actions stay
  // behind the explicit Saint Orra opener until the player taps it.
  await expect(page.locator('button[data-choice-id="light-vigil"]')).toBeHidden();
  await page.locator("#openVigilChoiceButton").click();
  await expect(page.locator('button[data-choice-id="light-vigil"]')).toBeVisible();
  await tapChoice(page, "accept-second-packet");
  await tapChoice(page, "deliver-packet");
  await waitForBeat(page, "packet-offered");
  await expect(page.locator("#packetButton")).toHaveText("Keep the seal");
});

// #3567: choose lives in aftersign/orchestrators/choice-orchestrator.js and
// writes Io's second-packet reply back into main.js `let` bindings through
// setter deps. If a setter were missing or the binding copied by value, the
// tapped reply would never reach Io's served line or the pointer stamp.
test("Io's served line speaks the reply to the second-packet choice the player tapped (#3567)", async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize(PHONE_VIEWPORT);
  const id = `second-packet-reply-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  await playRoute(page, `/aftersign/?slot=${id}&player=${id}`, nextJob("kind"));
  await waitForVersion(page);
  await waitForBeat(page, "io-next-job");
  const askReply =
    "The red tag opens a door Saint Orra has kept shut. She will tell you what it costs after you carry it there.";
  await expect(page.locator("#line")).not.toContainText(askReply);

  await tapChoice(page, "ask-what-changed");
  await expect(page.locator("#line")).toContainText(askReply, { timeout: WAIT_MS });

  await tapChoice(page, "accept-second-packet");
  await expect(
    page.locator('[data-aftersign-io-second-packet-pointer="accept-second-packet"]'),
  ).toBeVisible({ timeout: WAIT_MS });
  await expect(page.locator("#line")).not.toContainText(askReply);
});

// #3568: forceSave and resetSliceSave live in
// aftersign/orchestrators/persistence-orchestrator.js and reach main.js state
// only through deps. If the accept tap's forceSave lost its binding the
// accepted red tag would not survive a reload; if Start fresh's resetSliceSave
// did, the page would stay on Io's next-job beat instead of the opening packet.
test("an accepted red tag survives a reload, and Start fresh then returns to the opening blue packet (#3568)", async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize(PHONE_VIEWPORT);
  const id = `persist-reset-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const saves = recordSaveRequests(page);
  await playRoute(page, `/aftersign/?slot=${id}&player=${id}`, nextJob("kind"));
  await waitForVersion(page);
  await waitForBeat(page, "io-next-job");

  await tapChoice(page, "accept-second-packet");
  await expect(
    page.locator('[data-aftersign-io-second-packet-pointer="accept-second-packet"]'),
  ).toBeVisible({ timeout: WAIT_MS });

  await page.reload({ waitUntil: "load" });
  await waitForVersion(page);
  await waitForBeat(page, "io-next-job");
  await expect(page.locator("#packetButton")).toHaveText("Keep the seal", { timeout: WAIT_MS });

  const reset = page.locator("#resetButton");
  await expect(reset).toBeVisible({ timeout: WAIT_MS });
  const clearsBefore = saves.landedClears;
  await reset.click();
  await expect(reset).toHaveText("Confirm start fresh");
  await reset.click();
  await waitForLandedClear(page, saves, clearsBefore, WAIT_MS);
  await expect(page.locator('[data-beat-id="io-next-job"]')).toHaveCount(0, { timeout: WAIT_MS });
  await expect(page.locator("#packetButton")).toHaveAttribute("data-packet-job", "blue-packet", { timeout: WAIT_MS });
  await expect(page.locator("#packetButton")).toContainText("Blue packet");
});

test("asking what changed then lighting the vigil shows the vigil card with the light on, red tag accepted, and the road onward (#3100, #3545)", async ({ page }) => {
  test.setTimeout(COLD_START_MS);
  await page.setViewportSize(PHONE_VIEWPORT);
  const id = `light-vigil-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  await playRoute(page, `/aftersign/?slot=${id}&player=${id}`, nextJob("kind"));
  await waitForVersion(page);
  await waitForBeat(page, "io-next-job");
  await tapChoice(page, "ask-what-changed");
  const vigil = page.locator('button[data-choice-id="light-vigil"]:not([disabled])');
  await expect(vigil).toBeHidden();
  await page.locator("#openVigilChoiceButton").click();
  await expect(vigil).toBeVisible({ timeout: WAIT_MS });
  await expect(vigil).toHaveText(
    "Light the vigil — continue to the Unlit Door; Orra remembers the light you kept",
  );
  await vigil.click();
  await waitForEndingPublished(page);

  const endingCard = await readEndingCard(page);
  await expect(endingCard).toContainText("red tag for Saint Orra");
  await expect(endingCard).toContainText("South district light: lit");
  // #3545: the label promises the story continues toward the Unlit Door, so
  // what the player sees after the tap must be the intermediate vigil card
  // (not a terminal "End of Episode 1") plus the next playable step.
  const vigilCard = page.locator("#episodeOneEnding .episode-one-ending");
  await expect(vigilCard).toHaveCount(1);
  await expect(vigilCard).toHaveAttribute("data-ending-terminal", "false");
  await expect(vigilCard).toContainText("Saint Orra's vigil");
  await expect(page.locator("#episodeOneEnding")).not.toContainText("End of Episode 1");
  const carryRedTag = page.locator(
    'button[data-choice-id="carry-red-tag-to-saint-orra"]:not([disabled])',
  );
  await expect(carryRedTag).toBeVisible({ timeout: WAIT_MS });
  await expect(carryRedTag).toHaveText("Carry the red tag to Saint Orra");

  const freshContext = await page.context().browser()!.newContext({
    viewport: PHONE_VIEWPORT,
    hasTouch: true,
    isMobile: true,
  });
  const freshPage = await freshContext.newPage();
  await freshPage.goto(page.url(), { waitUntil: "load" });
  await waitForVersion(freshPage);
  const restoredEnding = await readEndingCard(freshPage);
  await expect(restoredEnding).toContainText("red tag for Saint Orra");
  await expect(restoredEnding).toContainText("South district light: lit");
  await freshContext.close();
});

async function carryRedTagToSaintOrra(page: Page): Promise<void> {
  const carry = page.locator(
    'button[data-choice-id="carry-red-tag-to-saint-orra"]:not([disabled])',
  );
  await expect(carry).toBeVisible({ timeout: WAIT_MS });
  await carry.click();
}

async function tapCarryRedTagWithPendingFeedback(page: Page): Promise<void> {
  const carry = page.locator('button[data-choice-id="carry-red-tag-to-saint-orra"]');
  await expect(carry).toBeVisible({ timeout: WAIT_MS });
  const recall = page.locator("#saintOrraRedTagRecall");
  let releaseSave!: () => void;
  const saveReleased = new Promise<void>((resolve) => { releaseSave = resolve; });
  let saveIntercepted!: () => void;
  const savePending = new Promise<void>((resolve) => { saveIntercepted = resolve; });
  let saveContinued!: () => void;
  const saveContinuedPromise = new Promise<void>((resolve) => { saveContinued = resolve; });
  const saveUrl = "**/aftersign/save/**";
  let heldCarrySave = false;
  await page.route(saveUrl, async (route) => {
    if (heldCarrySave || !route.request().postData()?.includes('"redTagDeliveredToSaintOrra":true')) {
      await route.continue();
      return;
    }
    heldCarrySave = true;
    saveIntercepted();
    await saveReleased;
    await route.continue();
    saveContinued();
  });
  await carry.tap();
  await savePending;
  await expect(carry).toHaveAttribute("data-pending", "true");
  await expect(carry).toBeDisabled();
  releaseSave();
  await saveContinuedPromise;
  await page.unroute(saveUrl);
  await expect(recall).toBeVisible({ timeout: WAIT_MS });
}

/**
 * After the red-tag recall, Saint Orra offers the archive control
 * (`data-orra-payback-action`, not a `data-choice-id` choice), then Maud
 * offers three name buttons (`data-maud-name-choice`). Tap both visibly.
 */
async function carryNameToMaud(
  page: Page,
  nameChoice: "remembered-name" | "archive-decoy",
): Promise<void> {
  const carryName = page.locator(
    'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])',
  );
  await expect(carryName, "Saint Orra's archive control must be visible").toBeVisible({ timeout: WAIT_MS });
  await carryName.click();
  const name = page.locator(`button[data-maud-name-choice="${nameChoice}"]:not([disabled])`);
  await expect(name, `Maud name button "${nameChoice}" must be visible`).toBeVisible({ timeout: WAIT_MS });
  await name.click();
  await expect(page.locator('button[data-choice-id="open-unlit-door"]')).toBeVisible({ timeout: WAIT_MS });
}

test.describe("Saint Orra red-tag recall", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  for (const [choiceId, expectedLine] of [
    ["accept-second-packet", "You took the red tag at once. I remember the hand that did not wait."],
    ["ask-what-changed", "You asked what changed before you carried it. I remember the question."],
  ] as const) {
    test(`recalls the real first tap after carrying the tag: ${choiceId}`, async ({ page, browser }) => {
      test.setTimeout(150_000);
      const slot = `orra-recall-${choiceId}-${Date.now()}`;
      // The player is named in the URL (the fresh context below reuses
      // page.url()): on the deployed Worker each browser mints its own id.
      const player = `e2e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      await page.goto(`/aftersign/?slot=${slot}&player=${player}`, { waitUntil: "load" });
      await waitForVersion(page);

      await runToEnding(page, "sealed", true, choiceId);
      await tapCarryRedTagWithPendingFeedback(page);
      await expect(page.locator("#saintOrraRedTagRecall")).toHaveText(expectedLine);

      const freshContext = await browser.newContext({
        viewport: PHONE_VIEWPORT,
        hasTouch: true,
        isMobile: true,
      });
      const freshPage = await freshContext.newPage();
      await freshPage.goto(page.url(), { waitUntil: "load" });
      await waitForVersion(freshPage);
      await expect(freshPage.locator("#saintOrraRedTagRecall")).toHaveText(expectedLine);
      await freshContext.close();
    });

    // #2732: the reset path rebuilds `state.player` in resetSliceSave().
    // Tap the visible reset control first, then play the funnel, so the
    // first-tap record is proven to survive the reset player shape.
    test(`recalls the real first tap after a visible reset: ${choiceId}`, async ({ page }) => {
      test.setTimeout(150_000);
      const slot = `orra-recall-reset-${choiceId}-${Date.now()}`;
      const saves = recordSaveRequests(page);
      await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
      await waitForVersion(page);

      const reset = page.locator("#resetButton");
      await expect(reset).toBeVisible({ timeout: WAIT_MS });
      const clearsBefore = saves.landedClears;
      // First tap arms the confirmation (#2955); the second one resets.
      await reset.click();
      await expect(reset).toHaveText("Confirm start fresh");
      await reset.click();
      // "Start fresh" rebuilds the state only after its save DELETE
      // returns; taps made before that are wiped with the old state.
      await waitForLandedClear(page, saves, clearsBefore, WAIT_MS);

      await runToEnding(page, "sealed", true, choiceId);
      await carryRedTagToSaintOrra(page);
      await expect(page.locator("#saintOrraRedTagRecall")).toHaveText(expectedLine);
    });
  }

  // #2724 AC-5: the neutral fallback. The player reaches the ending without
  // tapping either "Take the second packet" or "Ask what changed" (the vigil
  // tray is visible at io-next-job either way), so `redTagFirstTap` stays
  // null. The carry control still renders on the ending card, and Orra must
  // not claim a first tap the player never made.
  test("speaks the neutral courier line when the player never made a first tap", async ({ page }) => {
    test.setTimeout(150_000);
    const slot = `orra-recall-neutral-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    await waitForVersion(page);

    await runToEnding(page, "sealed", false);
    await carryRedTagToSaintOrra(page);

    const recall = page.locator("#saintOrraRedTagRecall");
    await expect(recall).toHaveText("You brought the red tag to my door. I remember the courier.");
    await expect(recall).not.toContainText("at once");
    await expect(recall).not.toContainText("asked what changed");
  });

  test("withheld-tag carry stays pending before the Saint Orra recall lands", async ({ page }) => {
    test.setTimeout(150_000);
    const slot = `orra-recall-withheld-${Date.now()}`;
    await page.setViewportSize(PHONE_VIEWPORT);
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    await waitForVersion(page);

    await runToEnding(page, "sealed", false);
    const recall = page.locator("#saintOrraRedTagRecall");
    await expect(recall).toHaveCount(0);
    await tapCarryRedTagWithPendingFeedback(page);
    await expect(recall).toHaveText(
      "You brought the red tag to my door. I remember the courier.",
    );

    const ending = page.locator('[data-ending-cause="vigil-spared"]');
    await expect(ending).toContainText("You spared the vigil");
    await expect(ending).toContainText("You brought the red tag to my door. I remember the courier.");
    await expect(ending).not.toContainText("The red tag was not accepted");
  });
});

test.describe("M3-E1 Episode 1 ending — served, phone-tapped", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  test("keeps the spare-vigil mercy outcome distinct after a visible phone tap (#3131)", async ({ page }) => {
    test.setTimeout(COLD_START_MS);
    await page.setViewportSize(PHONE_VIEWPORT);
    await page.goto(`/aftersign/?slot=spare-vigil-mercy-${Date.now()}`, { waitUntil: "load" });
    await waitForVersion(page);

    // The player can spare the vigil without accepting Io's red-tag offer.
    // Drive that exact reported path with visible taps, rather than a
    // window.__game hook, so a withheld tag cannot contradict the ending card.
    await runToEnding(page, "sealed", false, undefined, "spare-vigil");

    const card = await readEndingCard(page);
    await expect(card).toHaveAttribute("data-ending-id", "ending-vigil-spared");
    await expect(card).toHaveAttribute("data-ending-cause", "vigil-spared");
    await expect(card).toContainText("Saint Orra remembers your mercy");
    await expect(card).toContainText("South district light: out");
    await expect(card).not.toContainText("The red tag was not accepted");
    await expect(card).not.toContainText("red tag for Saint Orra");
  });

  test("Spare the vigil labels its continued red-tag route after a visible phone tap (#3552)", async ({ page }) => {
    test.setTimeout(COLD_START_MS);
    await page.setViewportSize(PHONE_VIEWPORT);
    await page.goto(`/aftersign/?slot=spare-vigil-label-${Date.now()}`, { waitUntil: "load" });
    await waitForVersion(page);

    // This follows the reported player-visible route to Spare and its
    // non-terminal red-tag continuation.
    await runToEnding(page, "sealed", true, undefined, "spare-vigil");

    const card = await readEndingCard(page);
    await expect(card).toHaveAttribute("data-ending-terminal", "false");
    await expect(page.locator("#spareVigilButton")).toHaveText(
      "Spare the vigil — continue to the Unlit Door; Orra remembers your mercy",
    );
    const carryRedTag = page.locator(
      'button[data-choice-id="carry-red-tag-to-saint-orra"]:not([disabled])',
    );
    await expect(carryRedTag).toBeVisible({ timeout: WAIT_MS });
    await expect(carryRedTag).toHaveText("Carry the red tag to Saint Orra");
  });

  test("keeps Light and Spare vigil memories distinct on the phone ending card after reload (#3138)", async ({ page, browser }) => {
    test.setTimeout(COLD_START_MS);

    const expectedByChoice = {
      "light-vigil": "You lit the vigil. Its light crossed the marsh after you left; I remember the hand that kept it alive.",
      "spare-vigil": "You spared the vigil. I carried its mercy through the night; I remember the weight you chose not to leave behind.",
    } as const;

    for (const [choiceId, expectedRecall] of Object.entries(expectedByChoice) as Array<
      [keyof typeof expectedByChoice, string]
    >) {
      const slot = `vigil-ending-memory-${choiceId}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const context = await browser.newContext({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });
      const phone = await context.newPage();
      await phone.goto(`/aftersign/?slot=${slot}&player=${slot}`, { waitUntil: "load" });
      await waitForVersion(phone);

      // runToEnding clicks the visible #lightVigilButton/#spareVigilButton,
      // never a window.__game input hook.
      await runToEnding(phone, "sealed", choiceId === "light-vigil", "accept-second-packet", choiceId);
      await expect(phone.locator("#saintOrraVigilRecall")).toHaveText(expectedRecall);

      await phone.reload({ waitUntil: "load" });
      await waitForVersion(phone);
      await expect(phone.locator("#saintOrraVigilRecall")).toHaveText(expectedRecall);
      await context.close();
    }
  });

  test("shows Episode 1 completion and the visibly tapped door choice", async ({ page }) => {
    test.setTimeout(COLD_START_MS);
    await page.setViewportSize(PHONE_VIEWPORT);
    const slot = `unlit-ending-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}&player=e2e-${slot.slice(-8)}`, { waitUntil: "load" });
    await playToDoor(page, "hang-new-sign", {
      reason: "kind",
      maud: "remembered-name",
      through: "door-choices",
    });
    await tapChoice(page, "hang-new-sign");

    const card = await readEndingCard(page);
    await expect(card.getByRole("heading", { name: "End of Episode 1" })).toBeVisible();
    await expect(card).toContainText("hung a new sign");
    const box = await card.boundingBox();
    expect(box).not.toBeNull();
    if (box) expect(box.y + box.height).toBeLessThanOrEqual(PHONE_VIEWPORT.height);
  });

  test("does not claim an Unlit Door action the player did not tap", async ({ page }) => {
    test.setTimeout(COLD_START_MS);
    await page.setViewportSize(PHONE_VIEWPORT);
    const slot = `unlit-no-false-memory-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}&player=e2e-${slot.slice(-8)}`, { waitUntil: "load" });
    await playToDoor(page, "protect-private-lie", {
      reason: "kind",
      maud: "archive-decoy",
      through: "door-choices",
    });
    await tapChoice(page, "protect-private-lie");

    const card = await readEndingCard(page);
    await expect(card).toContainText("protected the private lie");
    await expect(card).toContainText("Orra Bell pays with this district's light, which goes out");
    await expect(card).toContainText("Archive district lamp: out");
    await expect(card).not.toContainText("Maud loses the district light");
    await expect(card).not.toContainText("Mara Vell pays by carrying the darkness elsewhere");
    await expect(card).not.toContainText("kept the official record");
    await expect(card).not.toContainText("hung a new sign");
  });

  test("lit ending: protect-private-lie consequence keeps the district lit (#3287)", async ({ page }) => {
    test.setTimeout(COLD_START_MS);
    await page.setViewportSize(PHONE_VIEWPORT);
    const slot = `unlit-private-lie-lit-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}&player=e2e-${slot.slice(-8)}`, { waitUntil: "load" });
    await playToDoor(page, "protect-private-lie", {
      reason: "kind",
      maud: "remembered-name",
      through: "door-choices",
    });
    await tapChoice(page, "protect-private-lie");

    const card = await readEndingCard(page);
    await expect(card).toContainText("protected the private lie");
    await expect(card).toContainText("Archive district lamp: lit");
    await expect(card).toContainText("Mara Vell pays by carrying the darkness elsewhere, and this district stays lit");
    await expect(card).not.toContainText("goes out");
    await expect(card).not.toContainText("Archive district lamp: out");
    await expect(card).not.toContainText("Orra Bell pays with this district's light");
    await expect(card).not.toContainText("Maud loses the district light");
  });

  test("TRUE ending: sealed packet + carried red tag → ending-bell-true, lit light, no false memory", async ({
    page,
  }) => {
    test.setTimeout(COLD_START_MS);
    await page.setViewportSize(PHONE_VIEWPORT);

    const slot = `episode-one-ending-true-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    await waitForVersion(page);

    const oldNextJobLocation = await runToEnding(page, "sealed");

    const card = await readEndingCard(page);
    await expect(card).toHaveAttribute("data-ending-id", "ending-bell-true");
    await expect(card.locator("[data-district-light]")).toHaveAttribute("data-district-light", "lit");
    await expect(card).toContainText(/Saint Orra/i);
    // #2517: the ending's `line` renders as the visible outcome sentence.
    await expect(card.locator(".episode-one-ending__outcome")).toBeVisible();
    await expect(card.locator(".episode-one-ending__outcome")).toHaveText(
      "Io keeps the blue packet sealed in the record.",
    );
    await expect(card.locator(".episode-one-ending__recall")).toContainText(/blue packet sealed/i);
    await expect(card.locator(".episode-one-ending__recall")).toContainText(/accepted the red tag/i);
    await expect(card.locator(".episode-one-ending__recall")).not.toContainText(/handoff|delivered/i);
    await expect(card.locator(".episode-one-ending__recall")).toHaveCount(1);
    await expect(page.locator("#line")).not.toContainText(/blue packet sealed|accepted the red tag/i);
    await expect(page.locator("#line")).not.toContainText(/Choose before you leave/i);
    await expect(page.locator("#line")).not.toContainText(/handoff|delivered/i);
    // The player taps the exact screen position previously occupied by the
    // visible “Deliver next packet” control. Once the ending is rendered,
    // that touch must not revive the second-job beat.
    await page.mouse.click(oldNextJobLocation.x, oldNextJobLocation.y);
    await expect
      .poll(() => page.evaluate(() => (window as unknown as {
        __game?: { getSnapshot?: () => { scene?: { beat?: string } } };
      }).__game?.getSnapshot?.().scene?.beat))
      .not.toBe("io-next-job");
    await expectEndingOnlyControls(page);

    const snapshot = await readEndingSnapshot(page);
    expect(snapshot.endingId).toBe("ending-bell-true");
    expect(snapshot.endingCause).toBe("sealed-and-tagged");

    // Terminal-ending renderer restore path: the visible Start fresh tap
    // leaves the ending, and the controls hidden by the terminal branch
    // (marked data-ending-hidden) are un-hidden again.
    await page.locator("#resetButton").click();
    await expect(page.locator("#resetButton")).toHaveText("Confirm start fresh");
    await page.locator("#resetButton").click();
    await expect(page.locator("#episodeOneEnding [data-ending-id]")).toHaveCount(0);
    await expect(page.locator('[data-ending-hidden="true"]')).toHaveCount(0);
  });

  test("Start fresh clears the prior delivery before replaying Episode 1", async ({ page }) => {
    test.setTimeout(COLD_START_MS);
    await page.setViewportSize(PHONE_VIEWPORT);
    const slot = `episode-one-start-fresh-memory-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    await waitForVersion(page);

    await runToEnding(page, "sealed");
    // #2962: Start fresh is a two-tap confirm; the first tap only arms it.
    await page.locator("#resetButton").click();
    await expect(page.locator("#resetButton")).toHaveText("Confirm start fresh");
    await page.locator("#resetButton").click();

    await expect(page.locator("#packetButton")).toContainText("Blue packet");
    await expect(page.locator("#packetButton")).not.toContainText("Red tag");
    await expect(page.locator("#line")).toHaveText(
      "Keep it sealed if you want the city to trust you. I will remember which version of you touches that blue kiosk.",
    );

    // Replay through visible controls: Start fresh must suppress the earlier
    // run's recognition when Io first sees this new delivery.
    await page.locator("#packetButton").click();
    await tapChoice(page, "skip-kiosk-acknowledge");
    await tapChoice(page, "deliver-packet");
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    await expect(page.locator("#line")).toHaveText(
      "I don't know your pattern yet. Stand where the rain can see you.",
    );
    await expect(page.locator("#ioLedgerLine")).toHaveText("");
    await expect(page.locator("#ioRouteReturnLine")).toHaveCount(0);

    // Reload verifies that the fresh projection persists beyond this page's
    // in-memory reset; this spec does not independently inspect save requests.
    await page.reload({ waitUntil: "load" });
    await waitForVersion(page);
    await expect(page.locator("#packetButton")).toContainText("Blue packet");
    await expect(page.locator("#packetButton")).not.toContainText("Red tag");
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    await expect(page.locator("#line")).toHaveText(
      "I don't know your pattern yet. Stand where the rain can see you.",
    );
    await expect(page.locator("#ioLedgerLine")).toHaveText("");
    await expect(page.locator("#ioRouteReturnLine")).toHaveCount(0);
  });

  test("offered red tag without an acceptance tap never becomes an accepted-memory ending", async ({ page }) => {
    test.setTimeout(COLD_START_MS);
    await page.setViewportSize(PHONE_VIEWPORT);

    const slot = `episode-one-ending-unaccepted-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    await waitForVersion(page);

    await runToEnding(page, "sealed", false);

    const card = await readEndingCard(page);
    await expect(card).toHaveAttribute("data-ending-cause", "vigil-spared");
    await expect(card).not.toContainText(/accepted the red tag/i);
    await expect(card).toContainText(/spared the vigil/i);
    await expect(page.locator("#line")).not.toContainText(/Choose before you leave/i);
    await expect(card.locator(".episode-one-ending__bell")).toHaveCount(1);
    await expect(card.locator(".episode-one-ending__outcome")).not.toContainText(/Bell Archive/i);
    await expectEndingOnlyControls(page);
  });

  test("TRUE ending survives a fresh browser context on the same slot (durable restore)", async ({
    page,
    browser,
  }) => {
    test.setTimeout(COLD_START_MS);
    await page.setViewportSize(PHONE_VIEWPORT);

    const slot = `episode-one-ending-restore-${Date.now()}`;
    // Both contexts name the same player in the URL: on the deployed Worker
    // each browser mints its own id.
    const player = `e2e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    await page.goto(`/aftersign/?slot=${slot}&player=${player}`, { waitUntil: "load" });
    await waitForVersion(page);
    await runToEnding(page, "sealed");
    await expect(await readEndingCard(page)).toHaveAttribute("data-ending-id", "ending-bell-true");

    // A brand-new context shares NO localStorage / sessionStorage /
    // cookies with the first one, so the ending can only come back
    // through the durable same-slot restore path — never an in-tab
    // cache. Mirrors aftersign-saint-orra-durable-route.spec.ts.
    const returningContext = await browser.newContext({
      viewport: PHONE_VIEWPORT,
      hasTouch: true,
      isMobile: true,
    });
    const returningPage = await returningContext.newPage();
    try {
      await returningPage.goto(`/aftersign/?slot=${slot}&player=${player}`, { waitUntil: "load" });
      await waitForVersion(returningPage);
      await waitForEndingPublished(returningPage);
      const card = await readEndingCard(returningPage);
      await expect(card).toHaveAttribute("data-ending-id", "ending-bell-true");
      await expect(card.locator(".episode-one-ending__recall")).toContainText(/blue packet sealed/i);
      await expect(card.locator(".episode-one-ending__recall")).not.toContainText(/withheld the red tag/i);
      const snapshot = await readEndingSnapshot(returningPage);
      expect(snapshot.endingId).toBe("ending-bell-true");
      expect(snapshot.endingCause).toBe("sealed-and-tagged");
    } finally {
      await returningContext.close();
    }
  });

  test("FALSE ending (packet opened): ending-light-out, Io cites the opened packet, NEVER the red tag", async ({
    page,
  }) => {
    test.setTimeout(COLD_START_MS);
    await page.setViewportSize(PHONE_VIEWPORT);

    const slot = `episode-one-ending-opened-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    await waitForVersion(page);

    await runToEnding(page, "opened");

    const card = await readEndingCard(page);
    await expect(card).toHaveAttribute("data-ending-id", "ending-light-out");
    await expect(card).toHaveAttribute("data-ending-cause", "packet-opened");
    await expect(card.locator("[data-district-light]")).toHaveAttribute("data-district-light", "out");
    await expect(card).toContainText(/wrong name/i);
    // #2517: the ending's `line` renders as the visible outcome sentence.
    await expect(card.locator(".episode-one-ending__outcome")).toBeVisible();
    await expect(card.locator(".episode-one-ending__outcome")).toHaveText(
      "The blue packet was opened, and the district light goes out.",
    );

    // The P1 the first review surfaced: Io used to say "You withheld
    // the red tag" on this path, which is a FALSE MEMORY (the red tag
    // was armed by the handoff beat and carried through delivery).
    // After the fix the opened-packet run cites the opened packet
    // and NEVER the red tag.
    const recall = card.locator(".episode-one-ending__recall");
    await expect(recall).toContainText(/opened the blue packet/i);
    await expect(recall).not.toContainText(/withheld the red tag/i);
    await expectEndingOnlyControls(page);

    const snapshot = await readEndingSnapshot(page);
    expect(snapshot.endingId).toBe("ending-light-out");
    expect(snapshot.endingCause).toBe("packet-opened");
  });

  test("the two endings are distinct — ids differ and Io's closing line diverges", async ({ page }) => {
    test.setTimeout(COLD_START_MS);
    await page.setViewportSize(PHONE_VIEWPORT);

    const trueSlot = `episode-one-ending-pair-true-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${trueSlot}`, { waitUntil: "load" });
    await waitForVersion(page);
    await runToEnding(page, "sealed");
    const trueSnapshot = await readEndingSnapshot(page);
    const trueCard = await readEndingCard(page);
    const trueRecallText = (await trueCard.locator(".episode-one-ending__recall").textContent()) ?? "";

    const openedSlot = `episode-one-ending-pair-opened-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${openedSlot}`, { waitUntil: "load" });
    await waitForVersion(page);
    await runToEnding(page, "opened");
    const openedSnapshot = await readEndingSnapshot(page);
    const openedCard = await readEndingCard(page);
    const openedRecallText =
      (await openedCard.locator(".episode-one-ending__recall").textContent()) ?? "";

    expect(trueSnapshot.endingId).not.toBe(openedSnapshot.endingId);
    expect(trueSnapshot.endingCause).not.toBe(openedSnapshot.endingCause);
    expect(trueRecallText).not.toBe(openedRecallText);
    expect(trueRecallText.length).toBeGreaterThan(0);
    expect(openedRecallText.length).toBeGreaterThan(0);
  });
});
