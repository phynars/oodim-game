import { expect, test, type Browser, type Page } from "@playwright/test";
import { clearLocalStorage } from "./clearLocalStorage";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

// DURABLE SAVE/LOAD phone playtest. The harness is assertion-only: every
// player mutation below is a touch on a visible control.
import { expectedIoRecognitionLine } from "../src/ioRecognitionDialogue";

const PHONE_VIEWPORT = { width: 390, height: 844 };
// Cold-start budget for two full WebGL boots + a reload boot.  The
// original value (10s) tripped the well-documented SwiftShader
// cold-start flake class (#700/#506/#590/#766) on CI: on a fresh
// browser-context boot the composer + three.js scene routinely take
// > 10s to publish `window.__game.version === 1` under headless
// SwiftShader, so `waitForReady`'s `waitForFunction` timed out
// before the scene finished bringing itself up (Soren's #1645
// comment on d9ed8cd: the "durable-return-session" spec is red on
// this branch even though the PR itself is unrelated — a pre-
// existing flake this file now absorbs).  Sibling long-boot specs
// use 60s for the same reason — see `durable-save-load.spec.ts:10`
// (`WAIT_MS = 60_000`) and every 60s WAIT_MS in this directory.
const WAIT_MS = 60_000;
// #2336: deliverPacket() now writes the durable save twice — a
// synchronous `persistAuthoritative()` at `packet-delivered`, then a
// SECOND one inside a 1180ms setTimeout AFTER
// `setBeat("io-return-recognition")`. On the reload/clear/fresh-context
// restore paths below we wait for `io-return-recognition` BEFORE the
// restore so the second write has committed; the authoritative restore
// target is therefore `io-return-recognition` with the recognition line,
// not `packet-delivered` with the returning-session line.
// Sealed-outcome, route NOT listened (route is still armed at the kiosk
// in this spec because `#acknowledgeRouteButton` / `#skipRouteButton`
// are disabled before delivery). Mirrors
// expectedIoRecognitionLine("sealed", false) and matches
// SEALED_RECOGNITION_LINE in
// packet-delivered-cold-boot-affordance.spec.ts.
const SEALED_RECOGNITION_LINE = expectedIoRecognitionLine("sealed", false);

type FlagshipReadOnlySnapshot = {
  scene: { beat: string };
  packet: { delivered: boolean; sealed: boolean };
  delivery: { outcome: string };
  npcs: {
    io: {
      lastLine?: string | null;
      memory: Array<{ id?: string; object?: string; action?: string }>;
    };
  };
};

declare global {
  interface Window {
    __game?: {
      version?: number;
      scene?: { ready?: boolean; beat?: string };
      getSnapshot?: () => FlagshipReadOnlySnapshot;
    };
  }
}

async function waitForReady(page: Page): Promise<void> {
  await page.waitForFunction(
    () => window.__game?.version === 1 && window.__game?.scene?.ready === true,
    undefined,
    { timeout: WAIT_MS },
  );
}

async function snapshot(page: Page): Promise<FlagshipReadOnlySnapshot> {
  return page.evaluate(() => window.__game!.getSnapshot!());
}

async function tap(page: Page, selector: string): Promise<void> {
  const button = page.locator(selector);
  await expect(button).toBeVisible();
  await expect(button).toBeEnabled();
  await button.tap();
}

async function expectRestoredRecognitionSession(page: Page): Promise<void> {
  await waitForReady(page);
  await expect(page.locator("#line")).toBeVisible();
  // #2336: the authoritative save pins `io-return-recognition` (the
  // 1180ms setTimeout in deliverPacket() writes AFTER setBeat(...)),
  // so the recognition tier line lands on `#line` directly on restore.
  await expect(page.locator("#line")).toHaveText(SEALED_RECOGNITION_LINE);

  const restored = await snapshot(page);
  expect(restored.scene.beat).toBe("io-return-recognition");
  expect(restored.packet.delivered).toBe(true);
  expect(restored.packet.sealed).toBe(true);
  expect(restored.delivery.outcome).toBe("sealed");
  expect(restored.npcs.io.memory.length).toBeGreaterThan(0);
  expect(restored.npcs.io.memory.some((fact) => fact.object === "sealed")).toBe(true);
  expect(restored.npcs.io.lastLine).toBe(SEALED_RECOGNITION_LINE);
}

async function openFreshPhoneContext(browser: Browser): Promise<Page> {
  const context = await browser.newContext({
    viewport: PHONE_VIEWPORT,
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();

  // A new context starts without prior origin storage, but booting the game
  // intentionally writes its local cache. Check before navigation so this
  // proves isolation without treating expected boot persistence as a failure.
  const cookies = await context.cookies();
  expect(cookies).toEqual([]);
  return page;
}

test.describe("AFTERSIGN durable save/load phone playtest", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  test("a phone player recovers delivery facts and Io's returning-session line in a fresh browser context", async ({ browser, page }) => {
    // Two full WebGL boots + a real reload + a fresh-context boot exceed
    // Playwright's 30s default on shared runners. Extend the budget so the
    // cross-context leg isn't racing the timeout instead of the save/load
    // contract it's meant to prove.  Sibling `m-continue-next-job-played`
    // uses 120s for a three-beat played journey under the same
    // SwiftShader cold-start class (#700/#506/#590/#766); this spec's
    // three boots (initial + reload + fresh-context) demand at least
    // that headroom — 60s left the fresh-context boot racing the test
    // ceiling on cold SwiftShader.
    test.setTimeout(180_000);

    const slot = `durable-return-phone-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;
    // The "identified player" is named in the URL. On the deployed Worker
    // each browser mints its own id and keeps it in localStorage, so after
    // a storage clear or in a fresh context the player is the same one only
    // when the URL says so.
    const player = `e2e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const url = `/aftersign/?slot=${slot}&player=${player}`;
    await page.goto(url, { waitUntil: "load" });
    await waitForReady(page);

    const boot = await snapshot(page);
    expect(boot.scene.beat).toBe("packet-offered");
    expect(boot.packet.delivered).toBe(false);
    expect(boot.npcs.io.memory.length).toBe(0);
    await expect(page.locator("#acknowledgeRouteButton")).toBeDisabled();
    await expect(page.locator("#skipRouteButton")).toBeDisabled();

    // #3083: an untouched packet makes no seal claim, so the player taps the
    // packet to keep its seal before delivering. The delivery tap then
    // causes the shipping backend save.
    await tap(page, "#packetButton");
    await expect(page.locator("#packetButton")).toHaveAttribute("data-packet-button-copy-state", "sealed");
    await tap(page, "#deliverButton");
    await expect
      .poll(async () => (await snapshot(page)).packet.delivered, { timeout: WAIT_MS })
      .toBe(true);
    // After the delivery tap the beat advances to `packet-delivered` and
    // `#deliverButton` RELABELS (not hides) to "Return to Io" — the same
    // affordance `aftersign-recognition-reload.playtest.spec.ts:75-79`
    // asserts visible + enabled at this beat. Asserting `toBeHidden()`
    // here was wrong: the button stays visible, so CI reported
    // "Received: visible" against the previous revision.
    await expect(page.locator("#deliverButton")).toBeVisible({ timeout: WAIT_MS });
    // #3068: during the live auto-advance window it reads a pending status
    // instead, so no "Return to Io" shows and then vanishes.
    await expect(page.locator("#deliverButton")).toHaveText(/^(Io is reading the packet…|Return to Io)$/);
    const delivered = await snapshot(page);
    // A touch on the visible delivery control must still enter the packet
    // runtime's delivered beat through main.js's delegate.
    expect(delivered.scene.beat).toBe("packet-delivered");
    expect(delivered.delivery.outcome).toBe("sealed");
    expect(delivered.npcs.io.memory.length).toBeGreaterThan(0);

    // #2336: deliverPacket() auto-advances to `io-return-recognition`
    // ~1180ms after the delivery tap AND fires a SECOND
    // `persistAuthoritative()` inside that setTimeout. We MUST wait
    // for the beat transition before reloading — otherwise the reload
    // races the second persist and the restore target is undefined.
    // Once the beat is `io-return-recognition` in-memory, the second
    // write has already been issued and the authoritative save is
    // `io-return-recognition`, not `packet-delivered`.
    // Delivery now waits on the player's "Return to Io" tap (#3147).
    await returnToIoAfterDelivery(page);
    await expect
      .poll(async () => (await snapshot(page)).scene.beat, { timeout: WAIT_MS })
      .toBe("io-return-recognition");

    // Existing reload path: same context, a real document reload.
    // Restores DIRECTLY into `io-return-recognition` now.
    await page.reload({ waitUntil: "load" });
    await expectRestoredRecognitionSession(page);

    // Storage-loss path: a returning identified player must recover from the
    // backend record after origin-local storage is explicitly cleared.
    await clearLocalStorage(page, WAIT_MS);
    await page.goto(url, { waitUntil: "load" });
    await expectRestoredRecognitionSession(page);

    // Cross-context path: no cookies or localStorage are carried over. The
    // same identified slot must therefore recover from the backend record,
    // not the browser-local save.
    const freshPage = await openFreshPhoneContext(browser);
    try {
      await freshPage.goto(url, { waitUntil: "load" });
      await expectRestoredRecognitionSession(freshPage);
    } finally {
      await freshPage.context().close();
    }
  });
});
