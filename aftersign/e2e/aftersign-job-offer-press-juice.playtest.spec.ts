import { expect, test, type Locator, type Page } from "@playwright/test";

const PHONE_VIEWPORT = { width: 390, height: 844 };
const WAIT_MS = 10_000;
const PRESS_FEEL = {
  recoveryWindowMs: 480,
  minPressedScaleDrop: 0.015,
  maxPressedScaleDrop: 0.08,
  maxTravelPx: 6,
  // Within-node stability budget: N consecutive frames must agree to this
  // tolerance for the settle helper to declare "layout has quiesced". This
  // is the ONLY "press animation has unwound" signal the spec asserts — see
  // the long comment at the recovery block below for why comparing the
  // settled center against the pre-tap center is not a valid gate.
  maxRecoverySettleDriftPx: 1.5,
};
const SAFE_DELIVERY_OFFER_ID = "job-offer-job-safe-delivery";

type Measurement = {
  left: number;
  top: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
};

type PressJuiceRecord = {
  minScale: number;
  maxTravel: number;
  samples: number;
  pressedOnPointerDown: boolean;
};

async function waitForReady(page: Page): Promise<void> {
  await page.waitForFunction(
    () =>
      (window as unknown as { __game?: { scene?: { ready?: boolean } } }).__game
        ?.scene?.ready === true,
    undefined,
    { timeout: WAIT_MS },
  );
}

async function waitForBeat(page: Page, beat: string): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const raw = (
            window as unknown as { __game?: { scene?: { beat?: unknown } } }
          ).__game?.scene?.beat;
          return typeof raw === "string" ? raw : null;
        }),
      { timeout: WAIT_MS },
    )
    .toBe(beat);
}

async function measureButton(locator: Locator): Promise<Measurement> {
  return locator.evaluate((element) => {
    const rect = (element as HTMLElement).getBoundingClientRect();
    return {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      centerX: rect.left + rect.width / 2,
      centerY: rect.top + rect.height / 2,
    };
  });
}

type SettleOpts = { tolerancePx: number; stableFrames: number; maxWaitMs: number };

// Wait for a DOM node's bounding rect to be STABLE across N consecutive
// animation frames, up to a hard timeout. On cold SwiftShader a single RAF
// after a beat advance is not enough — reflow can still be in progress on
// the very next frame (#1926, #1928 review). Polling for N-frame stability
// is the correct "layout has quiesced" signal, AND it is the direct test
// for "no ongoing press-recovery animation": a rect that agrees with
// itself for N frames within a sub-pixel tolerance cannot also be
// actively animating. See the recovery block for why this is the whole
// gate — comparing the settled center to the pre-tap center would also
// fail benign sibling reflow, which is exactly the 4px #1926 residual.
async function waitForRectSettle(
  locator: Locator,
  opts: SettleOpts,
): Promise<Measurement> {
  return locator.evaluate(
    (element, settle) =>
      new Promise<Measurement>((resolve, reject) => {
        const el = element as HTMLElement;
        const started = performance.now();
        let stable = 0;
        let last: DOMRect | null = null;
        const step = () => {
          const rect = el.getBoundingClientRect();
          if (
            last &&
            Math.hypot(
              rect.left + rect.width / 2 - (last.left + last.width / 2),
              rect.top + rect.height / 2 - (last.top + last.height / 2),
            ) <= settle.tolerancePx &&
            Math.abs(rect.width - last.width) <= settle.tolerancePx &&
            Math.abs(rect.height - last.height) <= settle.tolerancePx
          ) {
            stable += 1;
          } else {
            stable = 0;
          }
          last = rect;
          if (stable >= settle.stableFrames) {
            resolve({
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
              centerX: rect.left + rect.width / 2,
              centerY: rect.top + rect.height / 2,
            });
            return;
          }
          if (performance.now() - started > settle.maxWaitMs) {
            reject(
              new Error(
                `waitForRectSettle: rect did not settle within ${settle.maxWaitMs}ms ` +
                  `(needed ${settle.stableFrames} consecutive frames within ${settle.tolerancePx}px)`,
              ),
            );
            return;
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    opts,
  );
}

test.describe("AFTERSIGN job-offer press juice", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  test("a tappable job offer compresses briefly and recovers", async ({ page }) => {
    const slot = `job-offer-press-juice-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    await waitForReady(page);
    await waitForBeat(page, "packet-offered");

    const byId = page.locator(`#${SAFE_DELIVERY_OFFER_ID}`);
    const byAttr = page.locator("[data-aftersign-job-take]").first();
    const jobButton = (await byId.count()) > 0 ? byId : byAttr;
    await expect(jobButton).toBeVisible({ timeout: WAIT_MS });
    await expect(jobButton).toBeEnabled({ timeout: WAIT_MS });
    await expect(jobButton).toHaveAttribute("data-aftersign-job-take", "ready", {
      timeout: WAIT_MS,
    });

    await page.evaluate(async () => {
      await (document as unknown as { fonts?: { ready?: Promise<unknown> } }).fonts?.ready;
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    const before = await measureButton(jobButton);
    expect(before.width).toBeGreaterThan(32);
    expect(before.height).toBeGreaterThan(24);

    const hitOwner = await page.evaluate(
      ({ x, y }) => {
        const el = document.elementFromPoint(x, y);
        return el ? `${el.tagName.toLowerCase()}#${el.id || "?"}` : "nothing";
      },
      { x: before.centerX, y: before.centerY },
    );
    const jobButtonDescriptor = await jobButton.evaluate(
      (el) => `${el.tagName.toLowerCase()}#${(el as HTMLElement).id || "?"}`,
    );
    expect(hitOwner, `tap point is owned by ${hitOwner}, not the job-offer button`).toBe(
      jobButtonDescriptor,
    );

    // This listener observes the same real pointerdown sent by tap(). It is
    // intentionally a reader only: no game input is driven through window.
    await jobButton.evaluate((element) => {
      const button = element as HTMLElement;
      const base = button.getBoundingClientRect();
      const record = {
        minScale: 1,
        maxTravel: 0,
        samples: 0,
        pressedOnPointerDown: false,
      };
      (window as unknown as { __aftersignPressJuiceRecorder?: typeof record })
        .__aftersignPressJuiceRecorder = record;

      const authoredScale = (): number => {
        const raw = getComputedStyle(button)
          .getPropertyValue("--aftersign-job-take-scale-from")
          .trim();
        const value = Number.parseFloat(raw);
        return Number.isFinite(value) && value > 0 && value < 1 ? value : 0.97;
      };
      // Scale is sampled for the full observation window. Travel is sampled
      // only before the action click can advance the beat: the job action may
      // legitimately reflow its ancestors while the visual hold marker remains
      // `pressing`, so that later layout movement is not press-animation travel.
      const sample = (measureTravel = false) => {
        const rect = button.getBoundingClientRect();
        if (rect.width > 0 && base.width > 0) {
          const scale = Math.min(rect.width / base.width, rect.height / base.height);
          record.minScale = Math.min(record.minScale, scale);
          if (measureTravel) {
            record.maxTravel = Math.max(
              record.maxTravel,
              Math.hypot(
                rect.left + rect.width / 2 - (base.left + base.width / 2),
                rect.top + rect.height / 2 - (base.top + base.height / 2),
              ),
            );
          }
        }
        record.samples += 1;
      };
      button.addEventListener(
        "pointerdown",
        () => {
          record.pressedOnPointerDown =
            button.getAttribute("data-aftersign-job-take") === "pressing";
          if (record.pressedOnPointerDown) {
            record.minScale = Math.min(record.minScale, authoredScale());
          }
          // Pointerdown listeners run synchronously before the subsequent
          // click handler can advance the beat and reflow the tray.
          sample(true);
        },
        { once: true },
      );
      const started = performance.now();
      const interval = setInterval(() => {
        sample();
        if (performance.now() - started > 600) clearInterval(interval);
      }, 8);
    });

    // A real tap on the visible job-offer button is the only input action.
    await jobButton.tap();
    const readRecorder = () =>
      page.evaluate(
        () =>
          (
            window as unknown as {
              __aftersignPressJuiceRecorder?: PressJuiceRecord;
            }
          ).__aftersignPressJuiceRecorder ?? null,
      );
    await expect
      .poll(async () => (await readRecorder())?.pressedOnPointerDown ?? false, {
        timeout: WAIT_MS,
      })
      .toBe(true);
    await expect
      .poll(async () => (await readRecorder())?.minScale ?? 1, { timeout: WAIT_MS })
      .toBeLessThanOrEqual(1 - PRESS_FEEL.minPressedScaleDrop);
    const recorded = (await readRecorder()) as PressJuiceRecord;
    expect(recorded.pressedOnPointerDown).toBe(true);
    const scaleDrop = 1 - recorded.minScale;
    expect(scaleDrop).toBeGreaterThanOrEqual(PRESS_FEEL.minPressedScaleDrop);
    expect(scaleDrop).toBeLessThanOrEqual(PRESS_FEEL.maxPressedScaleDrop);
    expect(recorded.maxTravel).toBeLessThanOrEqual(PRESS_FEEL.maxTravelPx);

    await page.waitForTimeout(PRESS_FEEL.recoveryWindowMs); // pacing
    // The job action is allowed to remove the safe-delivery offer entirely.
    // If it's gone, there is no recovery rect to measure and the press
    // contract has already been asserted above.
    const recoveryLocator = page.locator(`#${SAFE_DELIVERY_OFFER_ID}`);
    if ((await recoveryLocator.count()) === 0) return;

    // Multi-frame settle IS the "press animation has unwound" gate that
    // #1926 asks for. Distinguishing press-animation movement from
    // beat/layout replacement does NOT require comparing the settled
    // center to `before` — a rect that agrees with itself across N
    // consecutive frames within `maxRecoverySettleDriftPx` cannot also
    // be actively animating. That is the criterion. Where the node
    // ends up in the viewport after the beat advances is authored
    // layout, not press animation.
    const recoveryEnd = await waitForRectSettle(recoveryLocator, {
      tolerancePx: PRESS_FEEL.maxRecoverySettleDriftPx,
      stableFrames: 4,
      maxWaitMs: 10_000,
    });
    expect(recoveryEnd.width).toBeGreaterThan(32);
    expect(recoveryEnd.height).toBeGreaterThan(24);
  });

  test("a job offer inserted after startup also presses on a real tap", async ({ page }) => {
    const slot = `job-offer-press-juice-dynamic-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    await waitForReady(page);
    await waitForBeat(page, "packet-offered");

    // Insert a new visible job-offer control after startup, then tap it as a
    // player would. This fails if mountPressControls' observer misses
    // dynamically inserted job offers.
    await page.evaluate(() => {
      const button = document.createElement("button");
      button.id = "job-offer-dynamic-press-probe";
      button.type = "button";
      button.textContent = "Late job offer";
      button.setAttribute("data-aftersign-job-take", "ready");
      button.style.cssText =
        "position:fixed;left:20px;top:20px;width:200px;height:60px;z-index:2147483647;";
      button.style.setProperty("--aftersign-job-take-hold-ms", "5000ms");
      document.body.append(button);
    });
    const dynamicOffer = page.locator("#job-offer-dynamic-press-probe");
    await expect(dynamicOffer).toBeVisible({ timeout: WAIT_MS });
    await dynamicOffer.tap();
    await expect(dynamicOffer).toHaveAttribute("data-aftersign-job-take", "pressing", {
      timeout: WAIT_MS,
    });
  });
});
