import { expect, test, type Page } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { returnTone } from "./helpers/routes";

// AFTERSIGN return-tone choice FEEL trip-wire — phone-shaped playtest.
//
// SCOPE. The sibling `return-tone-choice-persistence.playtest.spec.ts`
// pins the committed-record contract; this spec is the JUICE-lane
// trip-wire. For each of the three return tones it starts at Io's
// return fork (registered `returnTone()` route), taps the visible tone
// control, and asserts:
//   1. the committed tone's VISIBLE record — not a hidden placeholder —
//      carries `[data-aftersign-return-surface][data-aftersign-return-tone]`
//      and all 11 tuned CSS variables pinned in
//      `apps/web/src/aftersign/returnToneChoiceFeel.ts`;
//   2. no other shared route button carries the marker;
//   3. after "Ask for next job" relabels the shared buttons, none of them
//      keeps the marker or inline vars (PR #3395 review F1/F2: a marker
//      stamped on a reused node must not leak to later beats).
//
// Kind and Evasive keep their own buttons at `return-tone-choice`.
// Blunt's button becomes "Ask for next job", so the disabled
// `#bluntReturnToneRecord` is Blunt's visible record and owns the feel.
//
// PLAYED, NOT DRIVEN. Every advance is a real `tap()` with Playwright's
// actionability and hit-target checks intact (no `force`). `window.__game`
// reads appear only in assertions (scene.beat).

const PHONE_VIEWPORT = { width: 390, height: 844 };
const WAIT_MS = 10_000;

const KIND_RETURN_REPLY =
  "Careful. Say that too often and people will start handing you breakable things.";

// Mirrors the pinned rows verbatim (with the applier's unit suffixes).
// `returnToneChoiceFeel.contract.test.ts` reds first on a table edit;
// this reds when the served page stops painting those numbers.
const RETURN_TONE_SURFACES = [
  {
    reason: "kind",
    tapSelector: "#acknowledgeRouteButton",
    surfaceSelector: "#acknowledgeRouteButton",
    vars: {
      "--aftersign-return-press-ms": "72ms",
      "--aftersign-return-lift-px": "5px",
      "--aftersign-return-settle-ms": "190ms",
      "--aftersign-return-easing": "cubic-bezier(0.2, 0.9, 0.18, 1)",
      "--aftersign-return-halo-scale": "1.08",
      "--aftersign-return-halo-fade-ms": "260ms",
      "--aftersign-return-shake-px": "0px",
      "--aftersign-return-tone-hz": "392",
      "--aftersign-return-tone-attack-ms": "8ms",
      "--aftersign-return-tone-release-ms": "180ms",
      "--aftersign-return-tone-gain": "0.055",
    },
  },
  {
    reason: "evasive",
    tapSelector: "#skipRouteButton",
    surfaceSelector: "#skipRouteButton",
    vars: {
      "--aftersign-return-press-ms": "58ms",
      "--aftersign-return-lift-px": "8px",
      "--aftersign-return-settle-ms": "150ms",
      "--aftersign-return-easing": "cubic-bezier(0.16, 1, 0.3, 1)",
      "--aftersign-return-halo-scale": "1.14",
      "--aftersign-return-halo-fade-ms": "210ms",
      "--aftersign-return-shake-px": "1.5px",
      "--aftersign-return-tone-hz": "523",
      "--aftersign-return-tone-attack-ms": "5ms",
      "--aftersign-return-tone-release-ms": "130ms",
      "--aftersign-return-tone-gain": "0.07",
    },
  },
  {
    reason: "blunt",
    tapSelector: "#deliverButton",
    surfaceSelector: "#bluntReturnToneRecord",
    vars: {
      "--aftersign-return-press-ms": "84ms",
      "--aftersign-return-lift-px": "3px",
      "--aftersign-return-settle-ms": "230ms",
      "--aftersign-return-easing": "cubic-bezier(0.34, 1.56, 0.64, 1)",
      "--aftersign-return-halo-scale": "1.2",
      "--aftersign-return-halo-fade-ms": "320ms",
      "--aftersign-return-shake-px": "2px",
      "--aftersign-return-tone-hz": "311",
      "--aftersign-return-tone-attack-ms": "12ms",
      "--aftersign-return-tone-release-ms": "220ms",
      "--aftersign-return-tone-gain": "0.06",
    },
  },
] as const;

const SHARED_ROUTE_BUTTONS = [
  "#acknowledgeRouteButton",
  "#skipRouteButton",
  "#deliverButton",
] as const;

const unique = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;

async function waitForBeat(page: Page, beat: string): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const raw = window.__game?.scene?.beat;
          return typeof raw === "string" ? raw : null;
        }),
      { timeout: WAIT_MS },
    )
    .toBe(beat);
}

const tap = async (page: Page, selector: string): Promise<void> => {
  const button = page.locator(selector);
  await expect(button).toBeVisible();
  await expect(button).toBeEnabled();
  await button.tap();
};

const readFeel = (page: Page, selector: string, names: string[]) =>
  page.locator(selector).evaluate((node, varNames) => {
    const style = getComputedStyle(node);
    const vars: Record<string, string> = {};
    for (const name of varNames) vars[name] = style.getPropertyValue(name).trim();
    return {
      surface: node.hasAttribute("data-aftersign-return-surface"),
      tone: node.getAttribute("data-aftersign-return-tone"),
      vars,
    };
  }, names);

const expectNoReturnFeel = async (
  page: Page,
  selector: string,
  context: string,
): Promise<void> => {
  const node = page.locator(selector);
  await expect(node, `${selector} ${context}: surface marker cleared`).not.toHaveAttribute(
    "data-aftersign-return-surface",
  );
  await expect(node, `${selector} ${context}: tone marker cleared`).not.toHaveAttribute(
    "data-aftersign-return-tone",
  );
  const inlineLift = await node.evaluate((el) =>
    (el as HTMLElement).style.getPropertyValue("--aftersign-return-lift-px"),
  );
  expect(inlineLift, `${selector} ${context}: inline feel vars cleared`).toBe("");
};

test.describe("AFTERSIGN return-tone choice feel (phone tap)", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });
  test.setTimeout(90_000);

  for (const { reason, tapSelector, surfaceSelector, vars } of RETURN_TONE_SURFACES) {
    test(`${reason} return tap stamps the tuned feel on its visible record and clears it at the next beat`, async ({
      page,
    }) => {
      await playRoute(
        page,
        `/aftersign/?slot=${unique(`return-tone-feel-${reason}`)}&player=${unique("player")}`,
        returnTone(),
      );
      await waitForBeat(page, "io-return-recognition");

      await expect(page.locator("#acknowledgeRouteButton")).toContainText(/^\s*Kind return\s*$/);
      await expect(page.locator("#skipRouteButton")).toContainText(/^\s*Evasive return\s*$/);
      await expect(page.locator("#deliverButton")).toContainText(/^\s*Blunt return\s*$/);

      // Before the player commits, no shared button carries a return feel.
      for (const selector of SHARED_ROUTE_BUTTONS) {
        await expect(page.locator(selector)).toHaveAttribute("aria-pressed", "false");
        await expect(page.locator(selector)).not.toHaveAttribute("data-aftersign-selected");
        await expectNoReturnFeel(page, selector, "before the tone tap");
      }

      await tap(page, tapSelector);
      await waitForBeat(page, "return-tone-choice");

      await expect
        .poll(() => readFeel(page, surfaceSelector, Object.keys(vars)), { timeout: WAIT_MS })
        .toEqual({ surface: true, tone: reason, vars });
      await expect(page.locator(surfaceSelector)).toBeVisible();

      // Only the committed tone's record carries the feel.
      for (const selector of [...SHARED_ROUTE_BUTTONS, "#bluntReturnToneRecord"]) {
        if (selector === surfaceSelector) continue;
        await expectNoReturnFeel(page, selector, `after the ${reason} tap`);
      }

      if (reason === "kind") {
        await expect(page.locator("#line")).toHaveText(KIND_RETURN_REPLY, { timeout: WAIT_MS });
        await expect(page.locator("#ioReturnToneReceipt")).toHaveText(
          "Kind return chosen. This choice is final.",
        );
      }
      await expect(page.locator("#deliverButton")).toContainText(/ask for next job/i);

      // The shared buttons are relabelled at the next beat; none may keep
      // the lift / glow of the return tone.
      await tap(page, "#deliverButton");
      await waitForBeat(page, "io-next-job");
      for (const selector of SHARED_ROUTE_BUTTONS) {
        await expectNoReturnFeel(page, selector, "at io-next-job");
      }
    });
  }
});
