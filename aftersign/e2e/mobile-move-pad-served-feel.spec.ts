import { expect, test } from "@playwright/test";

const COLD_START_MS = 90_000;

test("opening screen does not render the unused mobile move pad", async ({ page }) => {
  test.setTimeout(COLD_START_MS);
  await page.goto("/aftersign/?slot=mobile-move-pad-served-feel");

  await page.waitForFunction(() => window.__game?.version === 1, undefined, { timeout: 60_000 });

  const pad = page.locator("#movePad");
  await expect(pad).toBeHidden({ timeout: 30_000 });
});

test("the served packet release handler skips non-cancelable pointerup cancellation", async ({ page }) => {
  test.setTimeout(COLD_START_MS);
  await page.goto("/aftersign/?slot=mobile-move-pad-scroll-release");
  await page.waitForFunction(() => window.__game?.version === 1, undefined, { timeout: 60_000 });

  const prevented = await page.evaluate(() => {
    const packet = document.querySelector<HTMLElement>("#packetButton");
    if (!packet) throw new Error("packet button must be served");
    const release = new PointerEvent("pointerup", { bubbles: true, cancelable: false, pointerId: 7 });
    let prevented = false;
    const preventDefault = release.preventDefault.bind(release);
    release.preventDefault = () => { prevented = true; preventDefault(); };
    packet.dispatchEvent(release);
    return prevented;
  });

  expect(prevented, "the served release handler must not cancel a non-cancelable pointerup").toBe(false);
});
