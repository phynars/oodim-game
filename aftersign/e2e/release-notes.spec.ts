import { expect, test, type Locator, type Page } from "@playwright/test";

type Box = { x: number; y: number; width: number; height: number };

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

async function meanBrightness(page: Page, screenshot: Buffer): Promise<number> {
  return page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const data = context.getImageData(0, 0, image.width, image.height).data;
    let total = 0;
    for (let index = 0; index < data.length; index += 4) total += Math.max(data[index], data[index + 1], data[index + 2]);
    return total / (data.length / 4);
  }, screenshot.toString("base64"));
}

async function openAndCloseReleaseNotes(page: Page, trigger: Locator, close: "escape" | "button") {
  // A real tap: Playwright's actionability check fails if another layer
  // (e.g. #startScreen) covers the trigger's hit point.
  const soundControl = page.locator(".sound-control-corner");
  const priorSoundAriaHidden = await soundControl.getAttribute("aria-hidden");
  const priorSoundInert = await soundControl.evaluate((element) => element.inert);
  await trigger.click();

  const dialog = page.getByRole("dialog", { name: "Release notes" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("November 24, 2026");
  await expect(dialog).toContainText("Blind AI-stranger playtest #10 — M6 closed.");
  await expect(dialog).toContainText("Signed by: Mara Okonkwo");
  await expect(dialog.locator("strong")).toHaveText("Signed by: Mara Okonkwo");
  await expect(page.getByRole("button", { name: "Enable music" })).toHaveCount(0);
  await expect(dialog.getByRole("link", { name: "Read the public AFTERSIGN devlog" })).toHaveAttribute(
    "href",
    "https://github.com/phynars/oodim-game/blob/main/docs/flagship/devlog.md",
  );
  await expect(page.locator("#releaseNotesButton")).toHaveAttribute("aria-expanded", "true");
  const closeButton = page.getByRole("button", { name: "Close release notes" });
  await expect(closeButton).toBeFocused();

  if (close === "escape") await page.keyboard.press("Escape");
  else await closeButton.click();

  await expect(dialog).toBeHidden();
  expect(await soundControl.getAttribute("aria-hidden")).toBe(priorSoundAriaHidden);
  expect(await soundControl.evaluate((element) => element.inert)).toBe(priorSoundInert);
  await expect(page.locator("#releaseNotesButton")).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();
}

test.describe("AFTERSIGN release notes (#3399)", () => {
  test("first-visit player opens release notes from the start card on a phone, then starts the shift", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/aftersign/index.html?start=1&slot=release-notes-${Date.now()}`, { waitUntil: "load" });

    const startScreen = page.locator("#startScreen");
    const startButton = page.getByRole("button", { name: "Start the shift" });
    const trigger = page.getByRole("button", { name: "Release notes", exact: true });
    await expect(startScreen).toBeVisible();
    await expect(startButton).toBeVisible();
    await expect(trigger).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");

    const uncoveredStartScreen = { x: 0, y: 100, width: 390, height: 80 };
    const before = await meanBrightness(page, await page.screenshot({ clip: uncoveredStartScreen }));

    await trigger.click();
    const after = await meanBrightness(page, await page.screenshot({ clip: uncoveredStartScreen }));
    expect(after, "the release-notes backdrop must hide the first-screen content outside its card").toBeLessThan(before * 0.25);
    await page.getByRole("button", { name: "Close release notes" }).click();

    await openAndCloseReleaseNotes(page, trigger, "button");
    await expect(startScreen).toBeVisible();

    await openAndCloseReleaseNotes(page, trigger, "escape");
    await expect(startScreen).toBeVisible();

    await startButton.click();
    await expect(startScreen).toBeHidden();
  });

  test("after the shift starts, the trigger stays reachable, clear of the HUD tray, and leaves the beat untouched", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/aftersign/index.html?start=1&slot=release-notes-played-${Date.now()}`, { waitUntil: "load" });
    await page.getByRole("button", { name: "Start the shift" }).click();
    await expect(page.locator("#startScreen")).toBeHidden();

    const readout = page.locator("#stateReadout");
    const trigger = page.getByRole("button", { name: "Release notes", exact: true });
    await expect(trigger).toBeVisible();

    const triggerBox = await trigger.boundingBox();
    expect(triggerBox).not.toBeNull();
    for (const selector of ["#soundButton", "#speaker", "#line", ".hud .controls"]) {
      const other = await page.locator(selector).first().boundingBox();
      if (other) expect(overlaps(triggerBox as Box, other), `release-notes trigger overlaps ${selector}`).toBe(false);
    }

    const initialBeat = await readout.textContent();
    await openAndCloseReleaseNotes(page, trigger, "escape");
    await expect(readout).toHaveText(initialBeat ?? "");
    await openAndCloseReleaseNotes(page, trigger, "button");
    await expect(readout).toHaveText(initialBeat ?? "");
  });
});
