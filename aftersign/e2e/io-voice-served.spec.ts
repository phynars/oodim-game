// #1812 — tap-driven proof that Io's return-recognition voice
// (`ioReturnLine(state.delivery.outcome)`) reaches the served page as
// a player-visible sibling paragraph next to `#line`. Same shape as
// `io-loop-consequence-line-served.spec.ts` (sibling `#ioConsequenceLine`
// paragraph inside `#offeredJobs`): the shipped consumer stamps the
// selected copy module literal into ITS OWN paragraph, and this spec
// pins the visible textContent verbatim per outcome branch.
//
// PR #1824 (Soren's third REQUEST_CHANGES — the "unconsumed feedback
// module" block): the served renderer also calls
// `playIoReturnLineFeedback(returnPara, returnOutcome)` on the very
// element it just stamped the text into (see `aftersign/main.js`
// `renderText()` — the call landed in merged PR #1823, immediately
// after the `returnPara.textContent = returnLineText` assignment).
// That writer's ONLY player-visible side effect on the returnPara is
// the `data-io-return-feedback="<outcome>"` DOM stamp — the rise
// animation is decorative + reduced-motion-safe, the stamp is the
// idempotency key. So a tap-driven `toHaveAttribute` on that stamp
// is the exact "does the feedback FIRE on the rendered element the
// player touches" gate the reviewer asked for: no stamp → the
// served-page consumer never called into the feedback module, and
// this spec reds. Reviewer's local grep can't see the call in
// `main.js` (the file is 202KB, which our grep tool silently skips —
// see `readFileSync`-verified note), so the RUNTIME witness on the
// live DOM is the load-bearing proof, not the source search.
//
// The `data-io-return-feedback` attribute name is the exact key
// `playIoReturnLineFeedback` writes via `element.setAttribute` — see
// `aftersign/src/ioReturnLineFeedback.js` (pinned per-branch by the
// unit spec `ioReturnLineFeedback.test.js` in this PR). The keys
// (`"sealed" | "opened" | "unknown"`) reuse the SAME
// `IO_VOICE.returned` axis the text stamp already asserts, so the
// text-content assertion and the feedback-stamp assertion sit on
// ONE table.
//
// Second-source-of-truth guard (Soren's second REQUEST_CHANGES on
// PR #1813): `#line.textContent` at this beat is owned by
// `aftersign/src/ioRecognitionDialogue.ts::RETURNING_LINES` (pinned by
// `io-phone-ready-look-sound-contract.spec.ts:287` on `lineText`).
// This spec therefore asserts the voice literal against `#ioReturnLine`
// — the SIBLING paragraph the served renderer inserts alongside `#line`
// — and never touches `#line.textContent`. That keeps the voice module
// and the recognition-dialogue module on separate DOM nodes; the
// vocabulary contract for the branch key stays derived from `IO_VOICE`
// so the served stamp + the assertion live on ONE table.
//
// PLAYED-NOT-DRIVEN (Soren's third REQUEST_CHANGES on PR #1813): both
// branches drive the packet gesture through real DOM events on
// `#packetButton` — a plain Playwright `tap()` for SEALED, and a
// pointerdown/pointermove/pointerup sequence with a 12px pull past
// `OPEN_PULL_MIN_PX=10` for OPENED. Same shape as
// `performPacketGesture` in `io-recognition-return-visual-feel.spec.ts`
// and `holdChoiceViaDom` in `flagship-surface-contract.spec.ts`. No
// `window.__game.input.choose(...)` — every input is a rendered
// control the player can actually touch.

import { expect, test, type Page } from "@playwright/test";
// Vocabulary + literals contract for the packet-outcome axis. The
// keys of `IO_VOICE.returned` are the exact
// `"sealed" | "opened" | "unknown"` values the served stamp writes
// onto `data-aftersign-io-return-line`; its values are the exact
// strings the sibling paragraph's `textContent` must equal on each
// branch. Deriving both from the module — instead of duplicating —
// keeps the served stamp + the e2e assertion on ONE table.
import { IO_VOICE } from "../src/ioVoice.js";
import { IO_ROUTE_MEMORY_LINES } from "../../apps/web/src/aftersign/ioReturningSessionLines.ts";
// #2511 — first-scene route-return selector; the served
// `#ioRouteReturnLine` paragraph renders its `skippedReturn` entry.
import { getAftersignIoRouteReturnLine } from "../../apps/web/src/aftersign/ioFirstSceneDialogue.ts";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

const SEALED_OUTCOME_KEY = "sealed" as const;
const OPENED_OUTCOME_KEY = "opened" as const;

const WAIT_MS = 15_000;

// Phone context (Soren's fifth REQUEST_CHANGES on PR #1813). Every
// sibling phone-tap spec in `aftersign/e2e/` opts into touch via
// `test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true })`
// (see `io-second-packet-copy-served.spec.ts:70` and
// `aftersign-packet-offer-touch.playtest.spec.ts:38`). Without
// `hasTouch: true` Playwright throws
// `locator.tap: The page does not support tap.` on the very first
// `#packetButton.tap()` — both branches time out before ever reaching
// `#ioReturnLine`, and the tap-driven proof this PR exists to ship
// never actually runs.
const PHONE_VIEWPORT = { width: 390, height: 844 } as const;

// `#line` is stamped with the shipped `data-beat-id` attribute
// (see `AFTERSIGN_BEAT_ATTRIBUTE` in
// `aftersign/src/playerVisibleBeatDom.js`, and every sibling e2e in
// `aftersign/e2e/` — e.g. `io-loop-consequence-line-served.spec.ts`,
// `io-recognition-return-visual-feel.spec.ts`). Polling the served
// attribute name — not a made-up `data-aftersign-beat` — is what
// lets these gates actually resolve before the 15s timeout.
async function waitForBeat(page: Page, beat: string): Promise<void> {
  await expect
    .poll(
      () => page.locator("#line").getAttribute("data-beat-id"),
      { timeout: WAIT_MS },
    )
    .toBe(beat);
}

async function openAftersign(page: Page, slot: string): Promise<void> {
  await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
  await expect
    .poll(() => page.locator("#line").getAttribute("data-beat-id"), {
      timeout: WAIT_MS,
    })
    .toBe("packet-offered");
}

async function tapDeliverToRecognition(page: Page): Promise<void> {
  await page.locator("#deliverButton").tap();
  await returnToIoAfterDelivery(page);
  await waitForBeat(page, "io-return-recognition");
}

// Hold `#packetButton` for `holdMs` and inject a 12px pull halfway
// through — same pointer sequence sibling specs use to commit OPENED
// via the shipped `PacketIntentController`, not a harness hook. The
// pull sits inside `(OPEN_PULL_MIN_PX=10, DRIFT_CANCEL_PX=14]`.
async function holdOpenPacketButton(
  page: Page,
  holdMs: number,
  pullPx = 12,
): Promise<void> {
  await page.evaluate(
    async ({ ms, pull }) => {
      const node = document.querySelector<HTMLElement>("#packetButton");
      if (!node) throw new Error("#packetButton not found");
      const rect = node.getBoundingClientRect();
      const startX = rect.left + rect.width / 2;
      const startY = rect.top + rect.height / 2;

      node.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          pointerId: 1,
          button: 0,
          buttons: 1,
          pointerType: "touch",
          isPrimary: true,
          clientX: startX,
          clientY: startY,
        }),
      );

      await new Promise((resolve) => setTimeout(resolve, Math.floor(ms / 2)));

      node.dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          pointerId: 1,
          button: 0,
          buttons: 1,
          pointerType: "touch",
          isPrimary: true,
          clientX: startX + pull,
          clientY: startY,
        }),
      );

      await new Promise((resolve) =>
        setTimeout(resolve, ms - Math.floor(ms / 2)),
      );

      node.dispatchEvent(
        new PointerEvent("pointerup", {
          bubbles: true,
          pointerId: 1,
          button: 0,
          buttons: 0,
          pointerType: "touch",
          isPrimary: true,
          clientX: startX + pull,
          clientY: startY,
        }),
      );
      node.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    },
    { ms: holdMs, pull: pullPx },
  );
}

test.describe("AFTERSIGN Io return-voice sibling paragraph (phone tap)", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  test("sealed delivery serves Io's sealed return voice in the sibling #ioReturnLine paragraph", async ({
    page,
  }) => {
    await openAftersign(page, `io-voice-sealed-${Date.now()}`);

    // Plain tap on `#packetButton` commits SEALED (`PacketIntentController`
    // never crosses OPEN thresholds).
    await page.locator("#packetButton").tap();
    await waitForBeat(page, "packet-choice");
    await page.locator('[data-choice-id="skip-kiosk-acknowledge"]').tap();
    await tapDeliverToRecognition(page);
    await page.reload();
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");

    const skippedRouteLine = page.locator("#ioSkippedRouteLine");
    await expect(skippedRouteLine).toBeVisible({ timeout: WAIT_MS });
    await expect(skippedRouteLine).toHaveAttribute(
      "data-aftersign-io-route-memory",
      "skipped",
    );
    await expect(skippedRouteLine).toHaveText(IO_ROUTE_MEMORY_LINES.skipped.text);

    // #2511 — Io's first-scene skipped-route recognition line, selected
    // from the durable second-action memory written by the tapped
    // `skip-kiosk-acknowledge` choice and surviving the reload above.
    const expectedRouteReturn = getAftersignIoRouteReturnLine(false);
    const routeReturnLine = page.locator("#ioRouteReturnLine");
    await expect(routeReturnLine).toBeVisible({ timeout: WAIT_MS });
    await expect(routeReturnLine).toHaveAttribute(
      "data-aftersign-io-route-return-line",
      "skippedReturn",
    );
    await expect(routeReturnLine).toHaveAttribute(
      "data-aftersign-io-route-memory-key",
      "skipped_route",
    );
    await expect(routeReturnLine).toHaveText(expectedRouteReturn.text);

    const returnLine = page.locator("#ioReturnLine");
    await expect(
      returnLine,
      "sibling #ioReturnLine paragraph must be present at the recognition beat",
    ).toBeVisible({ timeout: WAIT_MS });
    await expect(returnLine).toHaveAttribute(
      "data-aftersign-io-return-line",
      SEALED_OUTCOME_KEY,
    );
    await expect(returnLine).toHaveText(IO_VOICE.returned.sealed);
    // Tap-driven proof the served renderer called
    // `playIoReturnLineFeedback` on the very element the player sees:
    // the writer's only DOM-visible side effect on `returnPara` is the
    // `data-io-return-feedback` stamp (the rise animation is
    // reduced-motion-safe + otherwise invisible to a headless run).
    // Absence of this stamp = the feedback module is unconsumed by the
    // shipped surface, which is the exact defect PR #1824's third
    // REQUEST_CHANGES pointed at.
    await expect(returnLine).toHaveAttribute(
      "data-io-return-feedback",
      SEALED_OUTCOME_KEY,
    );
    // #1901 (AI007) — tap-driven witness for the sibling TACTILE
    // writer (`aftersign/return-line-tactile.js::
    // playIoReturnLineTactileFeedback`) landing on the SAME node
    // as the audio/visual feedback above. The tactile writer's
    // only DOM-visible side effect is
    // `dataset.ioReturnTactileOutcome = outcome`, so absence of
    // this attribute = the shipped surface stopped invoking the
    // tactile module (the exact defect Soren blocked when the
    // contract pin only regex-matched the source). Also proves
    // BOTH feedbacks fire on the same `returnPara` at runtime —
    // not just co-located in a source grep.
    await expect(returnLine).toHaveAttribute(
      "data-io-return-tactile-outcome",
      SEALED_OUTCOME_KEY,
    );
    // AI006 witness: the tactile writer stamps the
    // `--io-return-accent` custom property, and its injected
    // stylesheet consumes it via `border-left-color`. Reading the
    // property back off `getComputedStyle` proves the custom
    // property is not dead-on-arrival — a CSS rule is actually
    // seeing it. SEALED = warm amber (`#f0c978`).
    const sealedAccent = await returnLine.evaluate((node) =>
      getComputedStyle(node).getPropertyValue("--io-return-accent").trim(),
    );
    expect(sealedAccent).toBe("#f0c978");
  });

  test("opened delivery serves Io's opened return voice in the sibling #ioReturnLine paragraph", async ({
    page,
  }) => {
    await openAftersign(page, `io-voice-opened-${Date.now()}`);

    // Real hold+pull on `#packetButton` — the shipped seal-break gesture,
    // driven by pointer events on the rendered control. Same shape as
    // `performPacketGesture` in `io-recognition-return-visual-feel.spec.ts`.
    await holdOpenPacketButton(page, 900);
    await waitForBeat(page, "packet-choice");
    await tapDeliverToRecognition(page);

    const returnLine = page.locator("#ioReturnLine");
    await expect(
      returnLine,
      "sibling #ioReturnLine paragraph must be present at the recognition beat",
    ).toBeVisible({ timeout: WAIT_MS });
    await expect(returnLine).toHaveAttribute(
      "data-aftersign-io-return-line",
      OPENED_OUTCOME_KEY,
    );
    await expect(returnLine).toHaveText(IO_VOICE.returned.opened);
    // Same tap-driven feedback-stamp proof as the sealed branch above,
    // this time on the OPENED axis. Reds if the served renderer stops
    // calling `playIoReturnLineFeedback(returnPara, "opened")`.
    await expect(returnLine).toHaveAttribute(
      "data-io-return-feedback",
      OPENED_OUTCOME_KEY,
    );
    // #1901 (AI007) — OPENED-branch tap-driven witness for the
    // sibling TACTILE writer. Same shape as the SEALED branch
    // above: absence of `data-io-return-tactile-outcome=opened`
    // = the served renderer stopped calling
    // `playIoReturnLineTactileFeedback(returnPara, "opened")`.
    await expect(returnLine).toHaveAttribute(
      "data-io-return-tactile-outcome",
      OPENED_OUTCOME_KEY,
    );
    // AI006 witness on the OPENED axis: red-orange accent
    // (`#d46b62`) proves the writer flipped the custom property
    // and the injected stylesheet is still reading it.
    const openedAccent = await returnLine.evaluate((node) =>
      getComputedStyle(node).getPropertyValue("--io-return-accent").trim(),
    );
    expect(openedAccent).toBe("#d46b62");

    // A missing route choice is not an early-run choice. This player only
    // touched the visible packet control and delivery action, so neither
    // skipped-route sibling may claim they ran before Io finished speaking.
    await expect(page.locator("#ioSkippedRouteLine")).toHaveCount(0);
    await expect(page.locator("#ioRouteReturnLine")).toHaveCount(0);

  });
});

test.describe("AFTERSIGN Io route-memory truth (phone tap)", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  test("no route choice never creates Io's early-run return line across two deliveries", async ({ page }) => {
    test.setTimeout(120_000);
    await openAftersign(page, `io-no-route-choice-${Date.now()}`);

    await page.locator("#packetButton").tap();
    await waitForBeat(page, "packet-choice");
    await page.locator('[data-choice-id="deliver-packet"]').tap();
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    await expect(page.getByText("You found the box anyway", { exact: false })).toHaveCount(0);
    await expect(page.locator("#ioRouteReturnLine")).toHaveCount(0);

    await page.locator('button[data-return-reason="kind"]:not([disabled])').tap();
    await waitForBeat(page, "return-tone-choice");
    await page.locator('[data-choice-id="ask-for-next-job"]').tap();
    await waitForBeat(page, "io-next-job");
    await page.locator('[data-choice-id="deliver-packet"]').tap();
    await waitForBeat(page, "packet-offered");

    await page.locator('button[data-offered-job-id="job-night-transfer"]').tap();
    await page.locator("#packetButton").tap();
    await waitForBeat(page, "packet-choice");
    await page.locator('[data-choice-id="deliver-packet"]').tap();
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");
    await expect(page.getByText("You found the box anyway", { exact: false })).toHaveCount(0);
    await expect(page.locator("#ioRouteReturnLine")).toHaveCount(0);
  });
});
