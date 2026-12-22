import { expect, test, type Locator, type Page } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { nextJob } from "./helpers/routes";

const PHONE_VIEWPORT = { width: 390, height: 844 } as const;
const WAIT_MS = 15_000;
const OFFERED_SAFE_DELIVERY_SELECTOR =
  'button[data-offered-job-id="job-safe-delivery"]';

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

async function reachPacketChoice(page: Page): Promise<void> {
  // Mirror the proven path from `aftersign-mloop-two-round.playtest.spec.ts`:
  // wait for the scene to be ready, wait for `packet-offered`, tap the
  // served offered-job button (NOT a `data-choice-id` selector — that
  // attribute isn't stamped on the offered-jobs tray), tap `#packetButton`,
  // and finally wait for the `packet-choice` beat before the caller asserts
  // on `#acknowledgeRouteButton` / `#soundButton`.
  await page.goto(`/aftersign/?slot=live-verify-${Date.now()}`, {
    waitUntil: "load",
  });
  await waitForReady(page);
  await waitForBeat(page, "packet-offered");
  const offered = page.locator(OFFERED_SAFE_DELIVERY_SELECTOR);
  await expect(offered).toBeVisible({ timeout: WAIT_MS });
  await offered.tap();
  await page.locator("#packetButton").tap();
  await waitForBeat(page, "packet-choice");
}

type Rect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
};

function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  );
}

const MIN_TOUCH_PX = 44;

async function expectChoiceTargetsInPhone(page: Page, choices: Locator, surface: string): Promise<void> {
  const count = await choices.count();
  expect(count, `${surface} must render player story decisions`).toBeGreaterThan(0);
  for (let index = 0; index < count; index += 1) {
    const choice = choices.nth(index);
    await expect(choice, `${surface} choice ${index} must be visible`).toBeVisible({ timeout: WAIT_MS });
    const box = await choice.boundingBox();
    expect(box, `${surface} choice ${index} must have a rendered hit area`).not.toBeNull();
    expect(box!.width, `${surface} choice ${index} width must meet the ${MIN_TOUCH_PX}px touch minimum`).toBeGreaterThanOrEqual(MIN_TOUCH_PX);
    expect(box!.height, `${surface} choice ${index} height must meet the ${MIN_TOUCH_PX}px touch minimum`).toBeGreaterThanOrEqual(MIN_TOUCH_PX);
    expect(box!.x, `${surface} choice ${index} must not overflow the left phone edge`).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width, `${surface} choice ${index} must not overflow the 390px phone edge`).toBeLessThanOrEqual(PHONE_VIEWPORT.width);
  }
}

test.describe("AFTERSIGN live-verify control and save path", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  test("a phone player sees explicit selected labels and a separate reset control", async ({ page }) => {
    test.setTimeout(120_000);
    await reachPacketChoice(page);

    // Current main labels the route-memory fork "I listened" / "I ran
    // early" (the first-person stance Io is asking about). After the
    // tap the label flips to its past-tense receipt — the player sees
    // "You listened" over the warm selected tile. The TEXT is the
    // receipt; the inline bg/border + aria-pressed are the state. The
    // sound tile below is different: once the offered job unlocks music,
    // it exposes the current action ("Mute music" / "Unmute music"),
    // sits outside the story choice group, and deliberately exposes no
    // pressed state. Since #3491 the offered-job tap no longer starts
    // music: the tile still offers "Enable music" here, the first tap
    // starts it ("Mute music"), and the next tap mutes ("Unmute music").
    const acknowledgementChoice = page.locator("#routeChoice");
    const deliveryRouteChoice = page.locator("#routeRiskChoice");
    await expect(acknowledgementChoice).toHaveAccessibleName(
      "Before delivery: did you listen to Io's route?",
    );
    await expect(acknowledgementChoice.locator(".route-choice-label")).toHaveText(
      "Before delivery: did you listen to Io?",
    );
    await expect(deliveryRouteChoice).toHaveAccessibleName(
      "Delivery route: choose a fast or safe route for this run",
    );
    await expect(deliveryRouteChoice.locator(".route-choice-label")).toHaveText(
      "Delivery route",
    );

    const acknowledge = page.locator("#acknowledgeRouteButton");
    await expect(acknowledge).toBeVisible({ timeout: WAIT_MS });
    await expect(acknowledge).toHaveText("I listened");
    await acknowledge.tap();
    await expect(acknowledge).toHaveAttribute("aria-pressed", "true");
    await expect(acknowledge).toHaveText(/you listened/i);

    const sound = page.locator("#soundButton");
    await expect(sound).toBeVisible({ timeout: WAIT_MS });
    await expect(sound).toHaveText("Enable music");
    await sound.tap();
    await expect(sound).toHaveText("Mute music");
    await sound.tap();
    await expect(sound).toHaveAttribute("data-kiosk-sound-selected", "true");
    await expect(sound).not.toHaveAttribute("aria-pressed", "true");
    await expect(sound).toHaveText("Unmute music");
    await expect(page.locator(".controls #soundButton")).toHaveCount(0);

    // The reset control is isolated into its own `.slice-save-controls`
    // row so a mis-aimed thumb reaching for the sound tile cannot
    // trigger a slice wipe. Absence from `.controls` + presence under
    // the save-controls selector pins the separation.
    await expect(page.locator(".controls #resetButton")).toHaveCount(0);
    const reset = page.locator(".slice-save-controls #resetButton");
    await expect(reset).toHaveText("Start fresh");

    // PR #2225 re-review (Soren): a structural assertion is not enough.
    // `.hud` sets `pointer-events: none`; only `.controls` re-enables
    // taps. The new `.slice-save-controls` row must opt in too, or the
    // Start fresh button is painted but dead. Tap it and wait for the
    // slice to wipe back to the fresh `packet-offered` beat — mirrors
    // the sibling `reset-route-risk-isolation.spec.ts:152` assertion.
    // If pointer-events isn't `auto` on `.slice-save-controls`, this
    // tap times out at 15s and the spec reds.
    // First tap arms the confirmation (#2955); the second one resets.
    await reset.tap();
    await expect(reset).toHaveText("Confirm start fresh");
    const cancelReset = page.locator("#cancelResetButton");
    await expect(cancelReset).toBeVisible();
    // A stale armed control must disarm before a later ordinary tap can
    // wipe the durable slice. This fails on main, where no expiry timer
    // is scheduled and the old armed label remains after 10 seconds.
    // State-quiesced: wait for the expiry timer to restore the label rather
    // than sleeping a fixed wall-clock interval.
    await page.waitForFunction(
      () => document.querySelector("#resetButton")?.textContent?.trim() === "Start fresh",
      undefined,
      { timeout: 15_000 },
    );
    await expect(reset).toHaveText("Start fresh");
    await expect(reset).not.toHaveAttribute("data-reset-confirmation");
    await expect(cancelReset).toBeHidden();
    // On the same page, a tap after expiry must re-arm (not wipe), and
    // Cancel must disarm it again without touching the save.
    await reset.tap();
    await expect(reset).toHaveText("Confirm start fresh");
    await expect(cancelReset).toBeVisible();
    await cancelReset.tap();
    await expect(reset).toHaveText("Start fresh");
    await expect(reset).not.toHaveAttribute("data-reset-confirmation");
    await expect(acknowledge).toHaveText(/you listened/i);
    // Reloading proves expiry did not clear the durable route acknowledgement;
    // the fresh confirmation sequence below is then the only operation that
    // returns the player to packet-offered.
    await page.reload();
    await expect(acknowledge).toHaveText(/you listened/i);
    await expect(reset).toHaveText("Start fresh");
    await reset.tap();
    await expect(reset).toHaveText("Confirm start fresh");
    await reset.tap();
    await expect(
      page.locator('[data-beat-id="packet-offered"]'),
      "a second tap in the new confirmation window must reset the slice",
    ).toBeVisible({ timeout: WAIT_MS });
    await expect(
      page.locator('[data-beat-id="packet-offered"]'),
      "Start fresh must be tappable — slice-save-controls row needs pointer-events: auto",
    ).toBeVisible({ timeout: WAIT_MS });
    await expect(
      sound,
      "Start fresh must restore the same Enable music affordance shown at boot",
    ).toHaveText("Enable music");
    // #3093 F2: the label alone is set by the same call as the reset, so
    // also prove the runtime agrees and that tapping the button does what
    // it says. Music was muted before reset; the tap must enable it
    // (playing, unmuted) — not toggle a still-running voice.
    const audio = () =>
      page.evaluate(() => {
        const a = (window as unknown as { __game?: { _runtime?: { audio?: Record<string, unknown> } } })
          .__game?._runtime?.audio ?? {};
        return { musicStarted: a.musicStarted, musicMuted: a.musicMuted };
      });
    await expect.poll(audio, { timeout: WAIT_MS }).toEqual({ musicStarted: false, musicMuted: false });
    await sound.tap();
    await expect(sound, "Enable music must start music, not mute it").toHaveText("Mute music", {
      timeout: WAIT_MS,
    });
    await expect.poll(audio, { timeout: WAIT_MS }).toEqual({ musicStarted: true, musicMuted: false });
  });

  test("phone taps reach the acknowledgement HUD button as touch pointers", async ({ page }) => {
    test.setTimeout(120_000);
    await reachPacketChoice(page);

    const acknowledge = page.locator("#acknowledgeRouteButton");
    await expect(acknowledge).toBeVisible({ timeout: WAIT_MS });
    await acknowledge.evaluate((button) => {
      button.addEventListener(
        "pointerdown",
        (event) => button.setAttribute("data-last-pointer-type", event.pointerType),
        { once: true },
      );
    });

    // This test exists for the pointerType check: the test above proves
    // a tap toggles the acknowledgement button, but not that the input
    // arrived as a touch pointer. The acknowledgement button (unlike the
    // sound tile) keeps aria-pressed, so it is asserted here to tie the
    // touch pointerdown to an activation in the same tap. Without it, a
    // pointerdown that some overlay swallowed before click would still
    // pass.
    await acknowledge.tap();
    await expect(acknowledge).toHaveAttribute("data-last-pointer-type", "touch");
    await expect(acknowledge).toHaveAttribute("aria-pressed", "true");
  });

  test("packet, route, delivery, offered-job, and vigil choices meet the phone touch-target contract", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto(`/aftersign/?slot=touch-target-${Date.now()}`, { waitUntil: "load" });
    await waitForReady(page);
    await waitForBeat(page, "packet-offered");
    const offeredJobs = page.locator('#offeredJobs button[data-offered-job-id]:visible');
    await expectChoiceTargetsInPhone(page, offeredJobs, "offered-job");
    await offeredJobs.first().tap();
    await page.locator("#packetButton").tap();
    await waitForBeat(page, "packet-choice");
    await expectChoiceTargetsInPhone(page, page.locator('button[data-aftersign-tap-choice]:visible'), "packet");
    await page.locator('button[data-choice-id="acknowledge-kiosk"]:visible').tap();
    await expectChoiceTargetsInPhone(page, page.locator('#routeRiskChoice button:visible'), "route");
    await page.locator('button[data-choice-id="deliver-packet"]:visible').tap();
    await waitForBeat(page, "packet-delivered");
    await expectChoiceTargetsInPhone(page, page.locator('button[data-choice-id="return-to-io"]:visible'), "delivery");

    const jobUrl = `/aftersign/?player=touch-target-${Date.now()}&slot=job`;
    await playRoute(page, jobUrl, nextJob("kind"));
    await expectChoiceTargetsInPhone(page, page.locator('#openVigilChoiceButton:visible'), "offered-job");
    await page.locator("#openVigilChoiceButton").tap();
    await expectChoiceTargetsInPhone(
      page,
      page.locator('button[data-choice-id="light-vigil"]:visible, button[data-choice-id="spare-vigil"]:visible'),
      "vigil",
    );
  });

  // GEOMETRY baseline for the same three controls the behavior test
  // above taps. The behavior test proves ack / sound / reset each FIRE
  // on a phone tap and that Start fresh is structurally outside
  // `.controls`. It does NOT prove the three controls are thumb-safe:
  //   - each ≥ 44 CSS-px (WCAG 2.5.5 / Apple HIG touch minimum), AND
  //   - no pairwise overlap in rendered boxes
  // The second point is the exact "mis-aimed thumb reaching for the
  // sound tile triggers a slice wipe" risk the behavior test's inline
  // comment gestures at but never measures. If Start fresh ever grew
  // into sound/ack, the structural `.controls #resetButton` count
  // would still be 0 and the behavior test would still pass — only
  // this geometry check catches that drift.
  // `packet-button-touch-target.contract.spec.ts` covers `#packetButton`
  // at the earlier `packet-offered` beat; this covers the three
  // post-choice controls.
  test("ack, sound, and Start fresh each meet the 44px touch minimum and never overlap", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await reachPacketChoice(page);

    const selectors = {
      acknowledge: "#acknowledgeRouteButton",
      sound: "#soundButton",
      reset: ".slice-save-controls #resetButton",
    } as const;

    for (const sel of Object.values(selectors)) {
      await expect(page.locator(sel)).toBeVisible({ timeout: WAIT_MS });
    }

    const boxes: Record<keyof typeof selectors, Rect | null> = {
      acknowledge: await page.locator(selectors.acknowledge).boundingBox(),
      sound: await page.locator(selectors.sound).boundingBox(),
      reset: await page.locator(selectors.reset).boundingBox(),
    } as Record<keyof typeof selectors, Rect | null>;

    for (const [name, box] of Object.entries(boxes) as Array<
      [keyof typeof selectors, Rect | null]
    >) {
      expect(box, `${name} must have a rendered hit area`).not.toBeNull();
      expect(
        box!.width,
        `${name} width must meet the ${MIN_TOUCH_PX}px touch minimum`,
      ).toBeGreaterThanOrEqual(MIN_TOUCH_PX);
      expect(
        box!.height,
        `${name} height must meet the ${MIN_TOUCH_PX}px touch minimum`,
      ).toBeGreaterThanOrEqual(MIN_TOUCH_PX);
    }

    // The marker is the runtime contract for every player story decision.
    // Check all choices rendered at this beat instead of duplicating a list
    // of IDs that would miss a new branch.
    const choices = page.locator('button[data-aftersign-tap-choice]:visible');
    const choiceCount = await choices.count();
    expect(choiceCount, "packet-choice must render player story decisions").toBeGreaterThan(0);
    for (let index = 0; index < choiceCount; index += 1) {
      const box = await choices.nth(index).boundingBox();
      expect(box, `story choice ${index} must have a rendered hit area`).not.toBeNull();
      expect(box!.width, `story choice ${index} width must meet the ${MIN_TOUCH_PX}px touch minimum`).toBeGreaterThanOrEqual(MIN_TOUCH_PX);
      expect(box!.height, `story choice ${index} height must meet the ${MIN_TOUCH_PX}px touch minimum`).toBeGreaterThanOrEqual(MIN_TOUCH_PX);
      expect(box!.x, `story choice ${index} must not overflow the left phone edge`).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width, `story choice ${index} must not overflow the 390px phone edge`).toBeLessThanOrEqual(PHONE_VIEWPORT.width);
    }

    const pairs: Array<[keyof typeof selectors, keyof typeof selectors]> = [
      ["acknowledge", "sound"],
      ["acknowledge", "reset"],
      ["sound", "reset"],
    ];
    for (const [a, b] of pairs) {
      expect(
        overlaps(boxes[a]!, boxes[b]!),
        `${a} (${JSON.stringify(boxes[a])}) must not overlap ${b} (${JSON.stringify(boxes[b])}) — mis-aimed thumb would hit the wrong control`,
      ).toBe(false);
    }
  });
});
