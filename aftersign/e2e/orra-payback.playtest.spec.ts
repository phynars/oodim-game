import { expect, test, type Page } from "@playwright/test";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";
import { redTagLeaveName } from "./helpers/routes";
import { playRoute } from "./helpers/route";

// M3-E1 (#2260) — Saint Orra's red-tag payback. The player's red-tag
// outcome must change which action id is enabled when they come back
// to Orra. The issue's acceptance criteria:
//   A. Two records with different outcomes expose different enabled
//      action ids (assert ELEMENT IDS, not copy).
//   B. The payback survives a reload (server-authoritative).
//   C. The new action is a real `button` with a stable `data-*` id.
//
// This spec does NOT assert any "ending beat" renders — the engine's
// `AftersignStoryBeatId` union terminates at `io-next-job`. Walking
// into an ending beat belongs to #2259's consumer spec.
//
// WALK NOTE (Soren PR #2264 review): the payback button only renders
// when `state.delivery.id === "red-tag"`, and that id is only armed
// on the SECOND round — through `ask-for-next-job` →
// `accept-second-packet` → round-two `deliver-packet`. Round one's
// `io-return-recognition` is a `blue-packet` return, where no
// payback button is expected. An earlier draft of this spec stopped
// at the round-one return beat and timed out waiting for the button;
// this version drives two full rounds.

const PHONE_VIEWPORT = { width: 390, height: 844 } as const;
const WAIT_MS = 15_000;
// A storage-free context boots cold (fresh SwiftShader WebGL context plus
// the DO save read). On a loaded CI shard that has overrun 15s even though
// the restore itself is correct, so the boot gets the cold-start budget the
// other fresh-context specs use.
const COLD_START_MS = 30_000;

async function waitForReady(page: Page): Promise<void> {
  await page.waitForFunction(
    () =>
      (window as unknown as { __game?: { scene?: { ready?: boolean } } })
        .__game?.scene?.ready === true,
    undefined,
    { timeout: COLD_START_MS },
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

// Walk ROUND 1 from a fresh slot through `io-return-recognition`
// (blue-packet) → `return-tone-choice` → `ask-for-next-job` →
// `io-next-job`, then arm the red-tag second packet and drive ROUND
// 2 to its own `io-return-recognition` — which is the first beat
// where `state.delivery.id === "red-tag"` and the Orra payback
// button is rendered. The round-one walk mirrors the canonical
// sequence pinned by `aftersign-mloop-two-round.playtest.spec.ts`;
// the round-two walk mirrors `red-tag-second-packet-round-2.spec.ts`
// (accept the red-tag packet at `io-next-job`, deliver, play the
// round through acknowledge → deliver → recognition).
async function reachRedTagIoReturnRecognition(page: Page): Promise<void> {
  await waitForReady(page);

  // Round 1 — fresh slot. The sole offered row is job-safe-delivery
  // (durable memory is "fresh"); taking it carries us through the
  // blue-packet route to the first io-return-recognition.
  await waitForBeat(page, "packet-offered");
  const firstRoundOffer = page
    .locator("#offeredJobs")
    .locator('button[data-offered-job-id="job-safe-delivery"]');
  await expect(firstRoundOffer).toBeVisible({ timeout: WAIT_MS });
  await firstRoundOffer.tap();
  await page.locator("#packetButton").tap();
  await waitForBeat(page, "packet-choice");
  await tapChoice(page, "acknowledge-kiosk");
  await tapChoice(page, "deliver-packet");
  await returnToIoAfterDelivery(page);
  await waitForBeat(page, "io-return-recognition");

  // Pick any return posture to pass through — `blunt` is the same
  // control the two-round spec uses. The posture does not gate the
  // payback branch; the next-job hand-off does.
  const bluntReturn = page.locator(
    'button[data-return-reason="blunt"]:not([disabled])',
  );
  await expect(bluntReturn).toBeVisible({ timeout: WAIT_MS });
  await bluntReturn.tap();
  await waitForBeat(page, "return-tone-choice");

  // `ask-for-next-job` arms `state.delivery.id = "red-tag"` and
  // advances to `io-next-job`. From here, `accept-second-packet`
  // commits the hand-off and `deliver-packet` re-enters round-two
  // `packet-offered` with the red-tag identity preserved.
  await tapChoice(page, "ask-for-next-job");
  await waitForBeat(page, "io-next-job");
  await tapChoice(page, "accept-second-packet");
  await tapChoice(page, "deliver-packet");

  // Round 2 — the red-tag identity is already armed. The offered
  // tray exposes two red-tag jobs (`job-night-transfer` /
  // `job-signed-receipt`); the choice doesn't gate the payback —
  // we drive night-transfer, same as the two-round spec's round-two
  // walk.
  await waitForBeat(page, "packet-offered");
  const secondRoundOffer = page
    .locator("#offeredJobs")
    .locator('button[data-offered-job-id="job-night-transfer"]');
  await expect(secondRoundOffer).toBeVisible({ timeout: WAIT_MS });
  await secondRoundOffer.tap();
  await page.locator("#packetButton").tap();
  await waitForBeat(page, "packet-choice");
  await tapChoice(page, "acknowledge-kiosk");
  await tapChoice(page, "deliver-packet");
  await returnToIoAfterDelivery(page);
  await waitForBeat(page, "io-return-recognition");

  // Guard the invariant the whole spec depends on: this
  // `io-return-recognition` is the red-tag one. If the guard trips,
  // the walk — not the payback render — is wrong.
  await page.waitForFunction(
    () =>
      (window as unknown as { __game?: { delivery?: { id?: string } } })
        .__game?.delivery?.id === "red-tag",
    undefined,
    { timeout: WAIT_MS },
  );
}

test.describe("Saint Orra payback — red-tag outcome gates the next action", () => {
  // `actionTimeout` bounds EVERY tap in the two-round walk, so a stall
  // names the exact step instead of burning the whole 180s budget
  // (Soren PR #2264 review: "diagnose where the walk stalls").
  test.use({
    viewport: PHONE_VIEWPORT,
    hasTouch: true,
    isMobile: true,
    actionTimeout: WAIT_MS,
  });

  test("leaving the name with Saint Orra shows an enabled replay control", async ({ page }) => {
    test.setTimeout(180_000);
    const id = Date.now();
    await playRoute(
      page,
      `/aftersign/?slot=orra-leave-name-${id}&player=e2e-${id}`,
      redTagLeaveName("kind"),
      { inViewport: true },
    );

    // #3491: the player turns music on by tapping it; Replay must keep it on.
    const enableMusic = page.getByRole("button", { name: "Enable music" });
    await expect(enableMusic).toBeVisible({ timeout: WAIT_MS });
    await enableMusic.tap({ timeout: WAIT_MS });
    await expect(page.getByRole("button", { name: "Mute music" })).toBeVisible({ timeout: WAIT_MS });

    const packetButton = page.locator("#packetButton");
    const box = await packetButton.boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;
    const cdp = await page.context().newCDPSession(page);
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] });
    await page.waitForFunction(
      () => (window as unknown as { __game?: { interaction?: { packetIntent?: { active?: boolean } } } }).__game?.interaction?.packetIntent?.active === true,
      undefined,
      { timeout: WAIT_MS },
    );
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + 12, y, id: 1 }] });
    // allowed: packet hold-to-open gate is a physical 450ms threshold (HOLD_TO_OPEN_MS)
    await page.waitForTimeout(500);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await waitForBeat(page, "packet-choice");
    await tapChoice(page, "acknowledge-kiosk");
    await tapChoice(page, "deliver-packet");
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");

    const leaveName = page.locator('button[data-orra-payback-action="leave-name-with-orra"]:not([disabled])');
    await expect(leaveName).toBeVisible({ timeout: WAIT_MS });
    await leaveName.tap({ timeout: WAIT_MS });

    const ending = page.locator("#episodeOneEnding [data-ending-id]");
    await expect(ending).toBeVisible({ timeout: WAIT_MS });
    const replay = ending.locator("#replayEpisodeOne");
    await expect(replay).toBeVisible({ timeout: WAIT_MS });
    await expect(replay).toBeEnabled();

    // PR #3467 F2: tapping Replay must actually restart Episode 1, not
    // just render an enabled button that does nothing.
    await replay.tap({ timeout: WAIT_MS });
    await waitForBeat(page, "packet-offered");
    await page.waitForFunction(
      () =>
        (window as unknown as { __game?: { story?: { endingId?: string | null } } })
          .__game?.story?.endingId == null,
      undefined,
      { timeout: WAIT_MS },
    );
    await expect(page.locator("#episodeOneEnding [data-ending-id]")).toHaveCount(0, { timeout: WAIT_MS });
    await expect(page.locator("#packetButton")).toBeVisible({ timeout: WAIT_MS });
    // #3491: Replay Episode 1 keeps the music the player turned on.
    await expect(page.locator("#soundButton")).toHaveText("Mute music", { timeout: WAIT_MS });
    await expect
      .poll(
        () =>
          page.evaluate(
            () =>
              (window as unknown as { __game?: { _runtime?: { audio?: { musicStarted?: boolean; musicMuted?: boolean } } } })
                .__game?._runtime?.audio ?? {},
          ),
        { timeout: WAIT_MS },
      )
      .toMatchObject({ musicStarted: true, musicMuted: false });
  });

  // Criteria A + C: at round-two `io-return-recognition` with the
  // sealed red-tag outcome, the enabled payback action is rendered
  // as a real `button` with the stable id
  // `data-orra-payback-action="carry-name-to-bell-archive"`. Asserts
  // the element id, not copy. Tapping the button commits the
  // outcome, which lands on three observable surfaces:
  //   - `state.player.orraPaybackAction` records the chosen id
  //     (durable; survives reload — the reload spec below pins it).
  //   - The button stamps `data-orra-payback-committed="<id>"` so
  //     the DOM proof is independent of a yet-unrendered ending beat.
  //   - The forward-hook ending-beat id (`ending-bell-archive`) is
  //     surfaced as `data-orra-payback-ending` for #2259's consumer.
  //
  // The opened-outcome branch is not driven here — the "open" gesture
  // on today's served kiosk is a timed packet hold that is
  // non-deterministic in CI. #2260's "two records with different
  // outcomes" criterion is covered by the pure module
  // (`aftersign/src/orraPayback.js`) and its unit coverage in
  // `aftersign/src/orraPayback.test.ts` (registered in
  // `aftersign/pure-runner.ts` under `runOrraPaybackChecks`); the
  // played-not-driven proof below anchors the sealed branch, which
  // is the one the issue names as the enabling outcome, AND taps
  // the button to prove the commit lands on a surface the player
  // can observe.
  test("sealed red-tag outcome exposes the carry-name payback action with a stable element id and the tap commits durably", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.goto(
      `/aftersign/?slot=orra-payback-sealed-${Date.now()}`,
      { waitUntil: "load" },
    );
    await reachRedTagIoReturnRecognition(page);

    const carryName = page.locator(
      'button[data-orra-payback-action="carry-name-to-bell-archive"]',
    );
    await expect(carryName).toBeVisible({ timeout: WAIT_MS });
    await expect(carryName).toBeEnabled();

    // The leave-with-Orra alternative must NOT be exposed on the
    // sealed branch — "two different outcomes expose different
    // enabled action ids" (criterion A). The sealed branch exposes
    // exactly one.
    const leaveWithOrra = page.locator(
      'button[data-orra-payback-action="leave-name-with-orra"]',
    );
    await expect(leaveWithOrra).toHaveCount(0);

    // Soren PR #2264 review AI006: the tap must land on a surface
    // nothing silently drops. Prior drafts routed the commit through
    // `setBeat("ending-bell-archive")` where no renderer owns the
    // beat; this version keeps the beat on `io-return-recognition`
    // and surfaces the commit as a durable state field + stamped
    // data attribute, both of which the spec reads below.
    // Bounded tap: the prior CI failure was an UNBOUNDED tap retrying
    // its hit-target check for 180s because the button inherited
    // `.hud { pointer-events: none }`. A bounded tap turns any
    // regression of that into a named 15s failure on this line.
    await carryName.tap({ timeout: WAIT_MS });

    // Durable state surface — `state.player.orraPaybackAction`.
    await page.waitForFunction(
      () =>
        (
          window as unknown as {
            __game?: { player?: { orraPaybackAction?: string | null } };
          }
        ).__game?.player?.orraPaybackAction === "carry-name-to-bell-archive",
      undefined,
      { timeout: WAIT_MS },
    );

    // DOM commit surface — the button stamps the committed action
    // and the forward-hook ending-beat id, and goes disabled so the
    // player can't double-commit.
    const committed = page.locator(
      'button[data-orra-payback-action="carry-name-to-bell-archive"]',
    );
    await expect(committed).toHaveAttribute(
      "data-orra-payback-committed",
      "carry-name-to-bell-archive",
      { timeout: WAIT_MS },
    );
    await expect(committed).toHaveAttribute(
      "data-orra-payback-ending",
      "ending-bell-archive",
    );
    await expect(committed).toBeDisabled();
  });

  // PR #2653 / #2649 (Mara review F1/F2): after the carry-name commit,
  // Maud's Bell Archive card renders into #episodeOneEnding — a `.hud`
  // sibling of `.controls`, and `.hud` is `pointer-events: none`. This
  // test TAPS a visible Maud name button (bounded, so an inherited
  // `none` regression fails in 15s on the tap line instead of hanging),
  // and asserts the hit-test at the button's centre lands on the button
  // itself, not the canvas underneath.
  test("Maud's Bell Archive name buttons are tappable after the carry-name commit and the tap selects the name", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.goto(`/aftersign/?slot=maud-bell-archive-${Date.now()}`, {
      waitUntil: "load",
    });
    await reachRedTagIoReturnRecognition(page);

    const carryName = page.locator(
      'button[data-orra-payback-action="carry-name-to-bell-archive"]',
    );
    await expect(carryName).toBeVisible({ timeout: WAIT_MS });
    await carryName.tap({ timeout: WAIT_MS });

    const card = page.locator(
      '#episodeOneEnding [data-beat="maud-bell-archive"]',
    );
    await expect(card).toBeVisible({ timeout: WAIT_MS });
    const nameButtons = card.locator("button[data-maud-name-choice]");
    await expect(nameButtons).toHaveCount(3);

    const remembered = card.locator(
      'button[data-maud-name-choice="remembered-name"]',
    );
    await expect(remembered).toBeVisible({ timeout: WAIT_MS });
    await remembered.scrollIntoViewIfNeeded();

    // The button must be the hit target at its own centre — proves the
    // `.hud` pointer-events: none is overridden for the Maud card.
    const hitsButton = await remembered.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const hit = document.elementFromPoint(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
      );
      return (
        getComputedStyle(el).pointerEvents !== "none" &&
        !!hit &&
        (hit === el || el.contains(hit))
      );
    });
    expect(hitsButton).toBe(true);

    await remembered.tap({ timeout: WAIT_MS });

    // The remembered name keeps the district lit. #3161: once the name
    // saves, the ending replaces the whole name-selection scene, so the
    // first tap is final — no name control (and no decoy) is left to tap.
    const ending = page.locator("#episodeOneEnding [data-ending-id]");
    await expect(ending).toHaveCount(1, { timeout: WAIT_MS });
    await expect(ending).toHaveAttribute("data-ending-id", "maud-bell-archive-lit");
    await expect(ending).toHaveAttribute("data-district-light", "lit");
    await expect(card).toHaveCount(0);
    await expect(page.locator("button[data-maud-name-choice]")).toHaveCount(0);
  });

  // Criterion B (Soren PR #2264 merge gate): the COMMITTED payback
  // survives the server-authoritative save. The played context taps
  // the carry-name action, then (1) a same-context reload and (2) a
  // separate, storage-free `browser.newContext()` on the same `?slot=`
  // must both boot with `__game.player.orraPaybackAction` set and the
  // button stamped committed + disabled. The fresh context shares no
  // cookies, localStorage or page memory with the played one, so the
  // restore can only come from the DO/D1 save written by
  // `buildPersistPayload` (player clone) and read back at boot
  // (`stored.player.orraPaybackAction` in aftersign/main.js).
  test("the committed payback action survives a reload and a storage-free fresh context on the same slot", async ({
    page,
    browser,
  }) => {
    test.setTimeout(180_000);
    // Both contexts name the same player in the URL: on the deployed Worker
    // each browser mints its own id.
    const player = `e2e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const slot = `orra-payback-reload-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}&player=${player}`, { waitUntil: "load" });
    await reachRedTagIoReturnRecognition(page);

    const carryName = page.locator(
      'button[data-orra-payback-action="carry-name-to-bell-archive"]',
    );
    await expect(carryName).toBeVisible({ timeout: WAIT_MS });
    await expect(carryName).toBeEnabled();
    await carryName.tap({ timeout: WAIT_MS });
    await expect(carryName).toHaveAttribute(
      "data-orra-payback-committed",
      "carry-name-to-bell-archive",
      { timeout: WAIT_MS },
    );

    await page.reload({ waitUntil: "load" });
    await expectCommittedPaybackRestored(page);

    const fresh = await browser.newContext({
      baseURL: test.info().project.use.baseURL,
      viewport: PHONE_VIEWPORT,
      hasTouch: true,
      isMobile: true,
    });
    try {
      // Storage-free by construction: assert it, so a future fixture
      // change that seeds storage cannot silently weaken the proof.
      const seeded = await fresh.storageState();
      expect(seeded.cookies).toHaveLength(0);
      expect(seeded.origins).toHaveLength(0);
      const freshPage = await fresh.newPage();
      await freshPage.goto(`/aftersign/?slot=${slot}&player=${player}`, { waitUntil: "load" });
      await expectCommittedPaybackRestored(freshPage);
    } finally {
      await fresh.close();
    }
  });
});

// Boot a page on a slot whose payback was already committed and assert
// the committed state came back: red-tag identity, the recognition beat
// (via "Return to Io" when the restore lands one step earlier), the
// durable `player.orraPaybackAction`, and the committed + disabled
// button stamps.
async function expectCommittedPaybackRestored(page: Page): Promise<void> {
  await waitForReady(page);
  const recognition = page.locator('[data-beat-id="io-return-recognition"]');
  const returnToIo = page.locator("#deliverButton", { hasText: "Return to Io" });
  await expect(recognition.or(returnToIo).first()).toBeVisible({ timeout: WAIT_MS });
  if (!(await recognition.isVisible())) {
    await returnToIo.tap();
  }
  await returnToIoAfterDelivery(page);
  await waitForBeat(page, "io-return-recognition");
  await page.waitForFunction(
    () => {
      const g = (window as unknown as {
        __game?: {
          delivery?: { id?: string };
          player?: { orraPaybackAction?: string | null };
        };
      }).__game;
      return g?.delivery?.id === "red-tag"
        && g?.player?.orraPaybackAction === "carry-name-to-bell-archive";
    },
    undefined,
    { timeout: WAIT_MS },
  );
  const restored = page.locator(
    'button[data-orra-payback-action="carry-name-to-bell-archive"]',
  );
  await expect(restored).toBeVisible({ timeout: WAIT_MS });
  await expect(restored).toHaveAttribute(
    "data-orra-payback-committed",
    "carry-name-to-bell-archive",
    { timeout: WAIT_MS },
  );
  await expect(restored).toHaveAttribute(
    "data-orra-payback-ending",
    "ending-bell-archive",
  );
  await expect(restored).toBeDisabled();
}
