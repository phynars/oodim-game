import { expect, test, type Page } from "@playwright/test";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

// AFTERSIGN — memory-divergence phone playtest (#1384).
//
// Two save slots with DIVERGENT durable memory, played tap-only on a
// phone viewport (375×812), must offer DIFFERENT job sets at the
// `packet-offered` beat:
//
//   SLOT A (empty memory, no prior delivery)
//     `computeOfferedJobs(undefined)` → `["job-safe-delivery"]`
//     → only `#job-offer-job-safe-delivery` renders.
//
//   SLOT B (completed prior delivery: `packet.delivered === true`,
//     durable delivery-outcome + route-attention facts in memory)
//     `computeOfferedJobs({ priorOutcome: "completed" })` →
//     `["job-night-transfer", "job-signed-receipt"]`
//     → both completed-set buttons render; the safe default is absent.
//
// Divergence is seeded through the REAL persistence lane: each slot's
// payload is PUT into the server-authoritative endpoint that
// `aftersign/main.js` reads at boot:
//   /aftersign/save/<player>/<slot>
// The player is one id per run, named in the page URL (`?player=`). On the
// deployed Worker each browser mints its own id, so a save seeded under a
// fixed id is never the one the page reads (until 11-12 this spec seeded
// `local-slice-player`, the id the client uses only on `localhost`).
// There is no browser-local fallback in the normal lane; a localStorage
// seed would be invisible to boot. The offered-set signal is Io's
// durable top-level `memory` array, which boot hydrates into
// `state.npcs.io.memory` before renderText() derives the offer list.
//
// Each slot then plays a FULL tap-only round on the phone viewport
// (packet tap → route ack → deliver → recognition → return tone),
// per #1384's "plays one complete round from EACH save via taps
// only" criterion — proving both divergent surfaces are PLAYABLE at
// phone size, not just rendered.
//
// Selectors match the shipped surface (`aftersign/main.js` renderText's
// computeOfferedJobs block + `playerVisibleBeatDom.js`):
//   - `[data-beat-id="<id>"]`         story-beat arrival gate
//   - `#packetButton`                 packet tap at packet-offered
//   - `button[data-choice-id="<id>"]` choice buttons
//   - `#job-offer-<jobId>` / `[data-job-id]` the offered-job buttons

const WAIT_MS = 10_000;
const COLD_START_MS = 60_000;

const BOOTSTRAP_PLAYER_ID = `e2e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const SAVE_ENDPOINT_BASE = "/aftersign/save";

// Phone playtest: iPhone-class portrait viewport. Every interaction in
// this spec is a tap on the served DOM at this size.
test.use({ viewport: { width: 375, height: 812 } });

async function waitForReady(page: Page): Promise<void> {
  await page.waitForFunction(
    () =>
      (window as unknown as { __game?: { scene?: { ready?: boolean } } }).__game
        ?.scene?.ready === true,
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

/** Read the offered-job id set stamped on the served #offeredJobs tray. */
async function offeredJobIds(page: Page): Promise<string[]> {
  return page.locator("#offeredJobs [data-job-id]").evaluateAll((nodes) =>
    nodes
      .map((node) => node.getAttribute("data-job-id") ?? "")
      .filter((id) => id.length > 0)
      .sort(),
  );
}

/** Durable memory-fact count as the served snapshot reports it. */
async function snapshotMemoryCount(page: Page): Promise<number> {
  return page.evaluate(() => {
    const game = (
      window as unknown as {
        __game?: {
          getSnapshot?: () => { npcs?: { io?: { memories?: unknown[] } } };
        };
      }
    ).__game;
    return game?.getSnapshot?.().npcs?.io?.memories?.length ?? -1;
  });
}

async function seedAuthoritativeSave(
  page: Page,
  slot: string,
  payload: Record<string, unknown>,
): Promise<void> {
  const encodedPlayerId = encodeURIComponent(BOOTSTRAP_PLAYER_ID);
  const encodedSlot = encodeURIComponent(slot);
  const saveUrl = `${SAVE_ENDPOINT_BASE}/${encodedPlayerId}/${encodedSlot}`;

  const putResponse = await page.request.put(saveUrl, {
    data: { payload },
    headers: { "content-type": "application/json" },
  });
  expect(
    putResponse.ok(),
    `seed PUT for slot ${slot} must succeed before page boot (HTTP ${putResponse.status()})`,
  ).toBe(true);

  const verifyResponse = await page.request.get(saveUrl, {
    headers: { accept: "application/json" },
  });
  expect(
    verifyResponse.ok(),
    `seed round-trip GET for slot ${slot} must succeed before page boot (HTTP ${verifyResponse.status()})`,
  ).toBe(true);

  const verifyBody = (await verifyResponse.json()) as {
    payload?: { memory?: unknown } | null;
  };
  expect(
    Array.isArray(verifyBody.payload?.memory),
    `seed round-trip payload for slot ${slot} must carry top-level Io memory`,
  ).toBe(true);
}

// Payload shapes mirror what `buildPersistPayload` writes and boot in
// `aftersign/main.js` reads back: top-level `beat`, `packet`,
// `delivery`, `player`, `memory` (Io's durable facts), `save`.
const EMPTY_MEMORY_SAVE = {
  beat: "packet-offered",
  packet: { delivered: false, route: null, sealed: true, deliveredAt: null },
  delivery: { outcome: "unknown" },
  player: {
    id: BOOTSTRAP_PLAYER_ID,
    name: null,
    flags: { io_intro_seen: true },
  },
  memory: [],
  save: { revision: 0 },
};

const COMPLETED_MEMORY_SAVE = {
  beat: "packet-offered",
  packet: {
    delivered: true,
    route: "blue rainline",
    sealed: true,
    deliveredAt: "2026-01-01T00:00:00.000Z",
  },
  delivery: { outcome: "sealed" },
  player: {
    id: BOOTSTRAP_PLAYER_ID,
    name: null,
    flags: { io_intro_seen: true },
  },
  memory: [
    {
      id: "fact-delivery-outcome-seeded",
      kind: "delivery-outcome",
      subject: "io",
      object: "sealed",
      sessionId: "session-seeded",
    },
    {
      id: "fact-route-attention-seeded",
      kind: "route-attention",
      subject: "io",
      object: "done",
      sessionId: "session-seeded",
    },
  ],
  save: { revision: 1 },
};

test.describe("AFTERSIGN memory divergence — phone playtest", () => {
  test("divergent saved memories offer divergent job sets, tap-playable at phone size", async ({
    page,
  }) => {
    test.setTimeout(COLD_START_MS);

    const stamp = Date.now();
    const slotA = `memdiv-empty-${stamp}`;
    const slotB = `memdiv-completed-${stamp}`;

    // Seed BOTH divergent saves before navigation — the slot-scoped
    // server endpoint is the same authority the served page reads at
    // boot, so the two payloads cannot interfere and cannot be faked by
    // browser-local state.
    await seedAuthoritativeSave(page, slotA, EMPTY_MEMORY_SAVE);
    await seedAuthoritativeSave(page, slotB, COMPLETED_MEMORY_SAVE);

    // ─────────────────────────────────────────────────────────────
    // SLOT A — empty memory. The safe-default job is the only offer.
    // ─────────────────────────────────────────────────────────────
    await page.goto(`/aftersign/?slot=${slotA}&player=${BOOTSTRAP_PLAYER_ID}`, { waitUntil: "load" });
    await waitForReady(page);
    await waitForBeat(page, "packet-offered");

    await expect(
      page.locator("#job-offer-job-safe-delivery"),
      "empty-memory slot should offer the safe default",
    ).toBeVisible({ timeout: WAIT_MS });
    await expect(
      page.locator("#job-offer-job-night-transfer"),
      "completed-set offer must NOT render for an empty-memory save",
    ).toHaveCount(0);
    await expect(
      page.locator("#job-offer-job-signed-receipt"),
      "completed-set offer must NOT render for an empty-memory save",
    ).toHaveCount(0);

    const idsA = await offeredJobIds(page);
    expect(idsA, "empty-memory offer set").toEqual(["job-safe-delivery"]);
    expect(
      await snapshotMemoryCount(page),
      "snapshot should mirror the seeded EMPTY memory",
    ).toBe(0);

    // Tap-only round at phone size: packet tap → route ack → deliver
    // → recognition beat. Proves the empty-memory lane is playable,
    // and that the offer surface clears once the opening beat ends.
    await page.locator("#packetButton").click();
    await waitForBeat(page, "packet-choice");
    await expect(
      page.locator('[id^="job-offer-"]'),
      "job-offer buttons must not persist past the packet-offered beat",
    ).toHaveCount(0, { timeout: WAIT_MS });

    await tapChoice(page, "acknowledge-kiosk");
    await tapChoice(page, "deliver-packet");
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    await tapReturnReason(page, "kind");
    await waitForBeat(page, "return-tone-choice");

    // ─────────────────────────────────────────────────────────────
    // SLOT B — completed prior delivery in durable memory. The
    // completed set renders; the safe default is gone.
    // ─────────────────────────────────────────────────────────────
    await page.goto(`/aftersign/?slot=${slotB}&player=${BOOTSTRAP_PLAYER_ID}`, { waitUntil: "load" });
    await waitForReady(page);
    await waitForBeat(page, "packet-offered");

    await expect(
      page.locator("#job-offer-job-night-transfer"),
      "completed-memory slot should offer night-transfer",
    ).toBeVisible({ timeout: WAIT_MS });
    await expect(
      page.locator("#job-offer-job-signed-receipt"),
      "completed-memory slot should offer signed-receipt",
    ).toBeVisible({ timeout: WAIT_MS });
    await expect(
      page.locator("#job-offer-job-safe-delivery"),
      "safe-default offer must NOT render for a completed-memory save",
    ).toHaveCount(0);

    const idsB = await offeredJobIds(page);
    expect(idsB, "completed-memory offer set").toEqual([
      "job-night-transfer",
      "job-signed-receipt",
    ]);
    expect(
      await snapshotMemoryCount(page),
      "snapshot should mirror the seeded COMPLETED memory",
    ).toBeGreaterThan(0);

    // THE divergence assertion: the two slots' offered id-sets differ.
    expect(idsB, "divergent saves must offer divergent job sets").not.toEqual(
      idsA,
    );
    expect(idsB).not.toContain("job-safe-delivery");

    // Complete tap-only round at phone size on the divergent lane too
    // (#1384: "plays one complete round from the second save via taps
    // only"): packet tap → route ack → deliver → recognition beat →
    // return tone. Same lane as slot A — deliver-packet at the
    // packet-choice beat runs the full delivery + recognition flow
    // regardless of the seeded prior-delivery state.
    await page.locator("#packetButton").click();
    await waitForBeat(page, "packet-choice");
    await expect(
      page.locator('[id^="job-offer-"]'),
      "job-offer buttons must not persist past the packet-offered beat",
    ).toHaveCount(0, { timeout: WAIT_MS });

    await tapChoice(page, "acknowledge-kiosk");
    await tapChoice(page, "deliver-packet");
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    await tapReturnReason(page, "kind");
    await waitForBeat(page, "return-tone-choice");
  });
});
