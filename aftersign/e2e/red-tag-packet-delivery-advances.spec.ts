import { expect, test, type Page } from "@playwright/test";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

// #2829 — the round-two red tag retains its packet gesture. The served
// spec reaches it through the visible touch flow and proves its tap gives a
// named, visible confirmation instead of silently re-rendering the label.

const WAIT_MS = 10_000;

type FlagshipReadOnlySnapshot = {
  scene: { beat: string };
};

declare global {
  interface Window {
    __game?: {
      version?: number;
      scene?: { ready?: boolean; beat?: string };
      getSnapshot?: () => FlagshipReadOnlySnapshot;
    };
    __returnSurfaceDownLabel?: string;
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

async function waitForBeat(page: Page, beat: string): Promise<void> {
  await expect
    .poll(async () => (await snapshot(page)).scene.beat, { timeout: WAIT_MS })
    .toBe(beat);
}

type ReturnBeat = "io-return-recognition" | "return-tone-choice";

// #3068: after a live delivery deliverPacket()'s ~1180ms timer moves the
// scene to Io's recognition beat by itself. "Return to Io" must therefore
// never be drawn in that window (it would show, then vanish before a phone
// tap). Record every label #deliverButton carries from the delivery until
// the recognition beat, then assert "Return to Io" was never one of them.
async function installDeliverLabelRecorder(page: Page): Promise<void> {
  await page.evaluate(() => {
    const button = document.getElementById("deliverButton")!;
    const w = window as unknown as { __deliverLabels: string[]; __deliverLabelObserver?: MutationObserver };
    w.__deliverLabelObserver?.disconnect();
    w.__deliverLabels = [button.textContent?.trim() ?? ""];
    const observer = new MutationObserver(() => {
      w.__deliverLabels.push(button.textContent?.trim() ?? "");
    });
    observer.observe(button, { childList: true, characterData: true, subtree: true });
    w.__deliverLabelObserver = observer;
  });
}

async function tapDeliverAndReachIo(page: Page): Promise<ReturnBeat> {
  await installDeliverLabelRecorder(page);
  await tap(page, "#deliverButton");
  await returnToIoAfterDelivery(page);
  await waitForBeat(page, "io-return-recognition");
  const labels = await page.evaluate(() => {
    const w = window as unknown as { __deliverLabels: string[]; __deliverLabelObserver?: MutationObserver };
    w.__deliverLabelObserver?.disconnect();
    return w.__deliverLabels;
  });
  // #3147: delivery no longer auto-advances. The delivered control is the
  // player's "Return to Io" tap, never a pending status it gets swapped from.
  expect(labels, "the delivered control offers Return to Io").toContain("Return to Io");
  expect(labels, "no pending status replaces the player's control").not.toContain("Io is reading the packet…");
  return "io-return-recognition";
}

// From Io's recognition beat, strike the blunt tone; a no-op when the
// recognition beat was not reached (see tapDeliverAndReachIo).
async function chooseBluntReturn(page: Page, reached: ReturnBeat): Promise<void> {
  if (reached === "io-return-recognition") {
    await expect(page.locator("#deliverButton")).toHaveText("Blunt return");
    await tap(page, "#deliverButton");
  }
  await waitForBeat(page, "return-tone-choice");
}

async function reachRoundTwoRedTag(page: Page, slotPrefix: string) {
    const slot = `${slotPrefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    await waitForReady(page);

    await expect(page.locator("#line")).toBeVisible();
    await expect(page.locator("#deliverButton")).toBeVisible();

    // Round one: deliver the first (blue) packet via the shipped
    // pointer-driven taps. The regression is on the round-two red-tag
    // seal, not the first-packet funnel.
    await tap(page, "#packetButton");
    const reached = await tapDeliverAndReachIo(page);

    // Choose a tone and return to Io so the round-two red-tag beat
    // renders. Blunt via `#deliverButton` is the shortest return path.
    await chooseBluntReturn(page, reached);

    await expect(page.locator("#deliverButton")).toHaveText("Ask for next job");
    await tap(page, "#deliverButton");
    await waitForBeat(page, "io-next-job");

    await expect(page.locator("#deliverButton")).toHaveText("View next jobs");
    await tap(page, "#deliverButton");

    await waitForBeat(page, "packet-offered");
    const packetButton = page.locator("#packetButton");
    await expect(packetButton).toBeVisible();
    await expect(packetButton).toHaveText("Red tag — Saint Orra · Keep the seal");
    return packetButton;
}

test.describe("AFTERSIGN red-tag round-two confirmation (#2829, #2356)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  // Each test plays two full deliveries through real taps; on a contended
  // CI runner that alone can pass the 30s default before any assertion runs.
  test.describe.configure({ timeout: 90_000 });

  // #2829 — tap the visible red-tag tile. Main keeps the original label
  // after this gesture, so the confirmation assertion fails there; the fix
  // names the successful seal on the tile.
  test("round-two red-tag delivery offers Return to Io and has no stale listened receipt", async ({ page }) => {
    const packetButton = await reachRoundTwoRedTag(page, "red-tag-tap");
    await tap(page, "#packetButton");
    await expect(packetButton).toHaveText("Red tag — Saint Orra · Keep the seal");
    await waitForBeat(page, "packet-choice");
    await expect(page.getByText("You listened", { exact: true })).toHaveCount(0);
    await tapDeliverAndReachIo(page);
    await expect(page.getByText("You listened", { exact: true })).toHaveCount(0);
  });

  // #3615: once the red tag has been delivered, only Return to Io may remain
  // actionable. This served regression asserts the reported visible symptom:
  // the spent Keep the seal control must not appear beside that return action.
  test("red-tag delivery hides the spent seal choice beside Return to Io", async ({ page }) => {
    await reachRoundTwoRedTag(page, "red-tag-spent-seal");
    await tap(page, "#packetButton");
    await waitForBeat(page, "packet-choice");
    await tap(page, "#deliverButton");
    await waitForBeat(page, "packet-delivered");

    await expect(page.getByRole("button", { name: "Return to Io" })).toBeVisible();
    await expect(page.locator("#packetButton")).toBeHidden();
  });

  // #3068 — the playtest path: tap "I listened" on the blue packet, then at
  // Io's next job touch the red tag directly (no "Deliver next packet").
  // Main carried round one's route choice into the red-tag tray, so it
  // rendered "You listened" before the player touched it on this delivery.
  test("red tag tapped straight from Io's next job shows no stale You listened", async ({ page }) => {
    const slot = `red-tag-stale-listen-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    await waitForReady(page);

    await tap(page, "#packetButton");
    await waitForBeat(page, "packet-choice");
    await tap(page, "#acknowledgeRouteButton");
    await expect(page.locator("#acknowledgeRouteButton")).toHaveText("You listened");
    const reached = await tapDeliverAndReachIo(page);
    await chooseBluntReturn(page, reached);
    await tap(page, "#deliverButton");
    await waitForBeat(page, "io-next-job");

    const packetButton = page.locator("#packetButton");
    await expect(packetButton).toHaveText("Red tag — Saint Orra · Keep the seal");
    await tap(page, "#packetButton");
    await waitForBeat(page, "packet-choice");
    await expect(packetButton).toHaveText("Red tag — Saint Orra · Keep the seal");
    await expect(page.locator("#acknowledgeRouteButton")).toHaveText("I listened");
    await expect(page.locator("#acknowledgeRouteButton")).not.toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("You listened", { exact: true })).toHaveCount(0);

    await tapDeliverAndReachIo(page);
    await expect(page.getByText("You listened", { exact: true })).toHaveCount(0);
  });

  // #2356 — NON-POINTER activation. Playwright's tap/click dispatch a
  // pointer stream that hits the pointerdown/pointerup funnel in
  // `inputAdapters.js`; only focus() + keyboard Enter on the focused
  // `<button>` exercises the `click` listener (detail === 0, no pointer
  // events). Without that listener this activation is a no-op and the beat
  // stays at `packet-offered`.
  test("round-two red-tag commits via keyboard activation (no pointer stream)", async ({
    page,
  }) => {
    const packetButton = await reachRoundTwoRedTag(page, "red-tag-keyboard");
    await packetButton.focus();
    await page.keyboard.press("Enter");
    await waitForBeat(page, "packet-choice");
    await expect(packetButton).toHaveText("Red tag — Saint Orra · Keep the seal");
  });
});
