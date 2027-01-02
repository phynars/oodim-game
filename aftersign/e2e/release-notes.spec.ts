import { expect, test, type Locator, type Page } from "@playwright/test";

type Box = { x: number; y: number; width: number; height: number };

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** Mean max-channel brightness of a PNG, or of `part` of it. `part` is in
 *  CSS px relative to the screenshot's clip, whose CSS width is `clipWidth`
 *  (the PNG may be at device scale). Measuring part of a shot already taken
 *  saves a screenshot: each one renders a WebGL frame, 2-6 s in the box. */
async function meanBrightness(page: Page, screenshot: Buffer, part?: { clipWidth: number } & Box): Promise<number> {
  return page.evaluate(async ([base64, region]) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    let [x, y, width, height] = [0, 0, image.width, image.height];
    if (region) {
      const scale = image.width / region.clipWidth;
      x = Math.round(region.x * scale);
      y = Math.round(region.y * scale);
      width = Math.max(1, Math.min(image.width - x, Math.round(region.width * scale)));
      height = Math.max(1, Math.min(image.height - y, Math.round(region.height * scale)));
    }
    const data = context.getImageData(x, y, width, height).data;
    let total = 0;
    for (let index = 0; index < data.length; index += 4) total += Math.max(data[index], data[index + 1], data[index + 2]);
    return total / (data.length / 4);
  }, [screenshot.toString("base64"), part ?? null] as const);
}

/** Count pixels whose max channel difference between two same-size PNGs exceeds `threshold`. */
async function visiblePixelDiff(page: Page, a: Buffer, b: Buffer, threshold: number): Promise<number> {
  return page.evaluate(async ([first, second, limit]) => {
    const load = async (base64: string) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, image.width, image.height).data;
    };
    const left = await load(first as string);
    const right = await load(second as string);
    let count = 0;
    for (let index = 0; index < left.length; index += 4) {
      const delta = Math.max(
        Math.abs(left[index] - right[index]),
        Math.abs(left[index + 1] - right[index + 1]),
        Math.abs(left[index + 2] - right[index + 2]),
      );
      if (delta > (limit as number)) count += 1;
    }
    return count;
  }, [a.toString("base64"), b.toString("base64"), threshold] as const);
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
  await expect(dialog).toContainText("Release notes now stay clear and easy to read while you play.");
  // docs/flagship/BRIEF.md: patch notes are signed by the avatar who shipped them.
  await expect(dialog).toContainText("Signed by: Mara Okonkwo");
  await expect(dialog.locator("strong")).toHaveText("Signed by: Mara Okonkwo");
  // #3574: the player-facing line, not internal QA wording.
  await expect(dialog).not.toContainText("Blind AI-stranger playtest");
  await expect(dialog).not.toContainText("M6 closed");
  await expect(page.getByRole("button", { name: "Enable music" })).toHaveCount(0);
  await expect(dialog.getByRole("link", { name: "Read the public AFTERSIGN devlog" })).toHaveAttribute(
    "href",
    "https://github.com/phynars/oodim-game/blob/main/docs/flagship/devlog.md",
  );
  await expect(page.locator("#releaseNotesButton")).toHaveAttribute("aria-expanded", "true");
  const devlogLink = dialog.getByRole("link", { name: "Read the public AFTERSIGN devlog" });
  const closeButton = page.getByRole("button", { name: "Close release notes" });
  await expect(closeButton).toBeFocused();

  // The Close button is the final control: Tab must cycle to the devlog link,
  // then Shift+Tab must cycle back instead of leaving the modal.
  await page.keyboard.press("Tab");
  await expect(devlogLink).toBeFocused();
  await page.keyboard.press("Shift+Tab");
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

    // Below the top-pinned notes card (#3574), over the start card's content.
    const uncoveredStartScreen = { x: 0, y: 400, width: 390, height: 80 };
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
    // The visible start button is the boot-composition boundary: a player
    // tap must still un-gate the HUD after the initializer delegates it.
    await expect(page.locator("[data-start-gated]")).toHaveCount(0);
  });

  // #3520 review F1 — the reported path: the shift is already running (Enable
  // music was tapped, which is start-gated), the first job offer's "Take the
  // safe job" sits in the tray, and Release notes opens over it. The offer
  // region must be dark under the backdrop, not readable through it.
  test("in-game: with the job offer visible, the release-notes backdrop hides 'Take the safe job' on a phone", async ({ page }) => {
    // Boot to the job offer plus five WebGL-page screenshots exceeds the 30 s
    // default on CI's software renderer (it timed out on the last screenshot).
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/aftersign/?slot=release-notes-offer-${Date.now()}`, { waitUntil: "load" });
    await expect(page.locator("#startScreen")).toBeHidden();
    await expect(page.locator('[data-beat-id="packet-offered"]')).toBeVisible({ timeout: 30_000 });

    await page.getByRole("button", { name: "Enable music" }).click();
    const safeJob = page.locator("#ioLoopAffordance").getByRole("button", { name: "Take the safe job" });
    await expect(safeJob).toBeVisible({ timeout: 30_000 });
    await safeJob.scrollIntoViewIfNeeded();
    const box = await safeJob.boundingBox();
    expect(box).not.toBeNull();
    // The whole offer row, full width, so the clip covers page area both
    // inside and outside the notes card.
    const offerRegion = { x: 0, y: Math.max(0, box!.y - 8), width: 390, height: box!.height + 16 };
    const before = await meanBrightness(page, await page.screenshot({ clip: offerRegion }));
    expect(before, "the job offer row must be visibly lit before the notes open").toBeGreaterThan(20);

    const trigger = page.getByRole("button", { name: "Release notes", exact: true });
    await trigger.click();
    const close = page.getByRole("button", { name: "Close release notes" });
    await expect(close).toBeVisible();
    await expect(page.locator("#releaseNotesPanel")).toBeVisible();

    const panelBox = await page.locator("#releaseNotesPanel").boundingBox();
    expect(panelBox, "the backdrop must cover the offer row").not.toBeNull();
    expect(panelBox!.y).toBeLessThanOrEqual(offerRegion.y);
    expect(panelBox!.y + panelBox!.height).toBeGreaterThanOrEqual(offerRegion.y + offerRegion.height);

    // #3574 — "Close release notes lands at the same height as Take the safe
    // job": a tap at the offer button's centre must land on the notes panel,
    // never on the offer underneath, and Close must not share its hit box.
    const hit = await page.evaluate(([x, y]) => {
      const element = document.elementFromPoint(x, y);
      return {
        inPanel: !!element?.closest("#releaseNotesPanel"),
        inOffer: !!element?.closest("#ioLoopAffordance"),
      };
    }, [box!.x + box!.width / 2, box!.y + box!.height / 2] as const);
    expect(hit.inOffer, "a tap on 'Take the safe job' must not reach the offer while notes are open").toBe(false);
    expect(hit.inPanel, "a tap on the offer row must land on the release-notes panel").toBe(true);
    const closeBox = await close.boundingBox();
    expect(closeBox).not.toBeNull();
    expect(overlaps(closeBox as Box, box as Box), "Close release notes must not sit on 'Take the safe job'").toBe(false);

    // 1) The offer must not read through anywhere in its row. Render probe
    //    only: screenshot the row with the open notes, then again with the
    //    job-offer tray hidden. If the tray shows through the backdrop or
    //    the card, the two differ. At 390×844 the button sits under the
    //    opaque card, so this holds at either alpha; the margin check below
    //    is the one that fails when the backdrop is reverted to 0.72.
    const withOffer = await page.screenshot({ clip: offerRegion });
    await page.evaluate(() => { (document.getElementById("ioLoopAffordance") as HTMLElement).style.visibility = "hidden"; });
    const withoutOffer = await page.screenshot({ clip: offerRegion });
    await page.evaluate(() => { (document.getElementById("ioLoopAffordance") as HTMLElement).style.visibility = ""; });
    const showThrough = await visiblePixelDiff(page, withOffer, withoutOffer, 16);
    expect(showThrough, "'Take the safe job' must not be visible through the open release notes").toBe(0);

    // 2) The page margin beside the card, on the offer's row, goes dark.
    //    Measured locally: lit 24.2 → 0.96 alpha 1.1, 0.72 alpha 5.4.
    const cardBox = await page.locator("#releaseNotesPanel .release-notes-card").boundingBox();
    expect(cardBox).not.toBeNull();
    const margin = { x: 0, y: offerRegion.y, width: Math.max(1, Math.floor(cardBox!.x)), height: offerRegion.height };
    // The margin is the left columns of the open-notes row shot (`withOffer`,
    // same page state: notes open, offer tray shown), so it is measured there
    // instead of taking another screenshot.
    const marginOpen = await meanBrightness(page, withOffer, {
      clipWidth: offerRegion.width,
      x: 0,
      y: 0,
      width: margin.width,
      height: margin.height,
    });
    await close.click();
    await expect(page.locator("#releaseNotesPanel")).toBeHidden();
    const marginClosed = await meanBrightness(page, await page.screenshot({ clip: margin }));
    expect(marginClosed, "the margin beside the offer must be lit with the notes closed").toBeGreaterThan(10);
    expect(marginOpen, "the backdrop must darken the page beside the offer").toBeLessThan(marginClosed * 0.1);
    await expect(safeJob).toBeVisible();
  });

  test("after the shift starts, the trigger stays reachable, clear of the HUD tray, and leaves the beat untouched", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // The shipped browser-test boot skips the title card unless `start=1`.
    // This covers the same already-playing state as production verification;
    // forcing the test-only card made the served replay depend on that opt-in.
    await page.goto(`/aftersign/index.html?slot=release-notes-played-${Date.now()}`, { waitUntil: "load" });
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

    // The served build fills this readout after the trigger becomes visible.
    // Capture the settled beat so this checks that the dialog does not mutate it.
    await expect(readout).toContainText("packet sealed");
    const initialBeat = await readout.textContent();
    await openAndCloseReleaseNotes(page, trigger, "escape");
    await expect(readout).toHaveText(initialBeat ?? "");
    await openAndCloseReleaseNotes(page, trigger, "button");
    await expect(readout).toHaveText(initialBeat ?? "");
  });
});
