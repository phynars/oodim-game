import { expect, test, type Page } from "@playwright/test";

import { playRoute } from "./helpers/route";
import { beginEpisodeTwo, doorChoices, nextJob } from "./helpers/routes";

const WAIT = 15_000;

test.describe("Niko identity and current controls (#3259)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  // CI replays each route in full (no checkpoint), which outruns 30 s.
  test.beforeEach(() => test.setTimeout(180_000));

  test("shows a Niko Thread name card with a one-line intro before Niko's first line", async ({ page }) => {
    const url = gameUrl("niko-greeting");
    await playRoute(page, url, beginEpisodeTwo("blunt", "archive-decoy", "keep-official-record"), { inViewport: true });
    await tap(page, "#beginEpisodeTwo");

    const niko = page.locator("#nikoThread");
    const nameCard = niko.locator("[data-niko-name-card]");
    const routeLine = niko.locator("[data-niko-route]");
    await expect(nameCard).toBeVisible({ timeout: WAIT });
    await expect(nameCard.locator("strong")).toHaveText("Niko Thread");
    await expect(nameCard.locator("p")).toHaveCount(1);
    await expect(routeLine).toBeVisible();
    await expect(nameCard.locator("xpath=following-sibling::*[1]")).toHaveAttribute("data-niko-route");
  });

  test("next-job screen shows no Lit stair, return-tone, Saint Orra or vigil buttons", async ({ page }) => {
    await playRoute(page, gameUrl("current-controls"), nextJob("blunt"), { inViewport: true });

    for (const name of [/^Lit stair/, /^Kind return/, /^Evasive return/, /^Blunt return/, /^Meet Saint Orra/, /^Light the vigil/, /^Spare the vigil/]) {
      await expect(page.getByRole("button", { name })).toHaveCount(0);
    }
    await expect(page.locator("#openVigilChoiceButton")).toBeVisible();
  });

  test("vigil ending stays reachable through one opener from the next-job screen", async ({ page }) => {
    await playRoute(page, gameUrl("vigil-opener"), nextJob("kind"), { inViewport: true });
    await tap(page, "#openVigilChoiceButton");
    await expect(page.getByRole("button", { name: /^Meet Saint Orra/ })).toBeVisible();
    await tap(page, "#lightVigilButton");
    await expect(page.locator('#episodeOneEnding [data-ending-id]')).toBeVisible({ timeout: WAIT });
  });

  test("receipt names the visible Keep the seal action", async ({ page }) => {
    await playRoute(page, gameUrl("seal-receipt"), nextJob("blunt"), { inViewport: true });
    await tap(page, 'button[data-choice-id="accept-second-packet"]');
    const packetButton = page.locator("#packetButton");
    await expect(packetButton).toHaveText("Red tag — Saint Orra · Keep the seal");
    await tap(page, "#packetButton");
    await expect(packetButton).toHaveText("Red tag — Saint Orra · Keep the seal");
  });

  test("first packet screen explains the seal before its action", async ({ page }) => {
    await page.goto(gameUrl("seal-explanation"), { waitUntil: "load" });
    const explanation = page.locator("[data-seal-explanation]");
    await expect(explanation).toHaveCount(1);
    await expect(explanation).toBeVisible({ timeout: WAIT });
    await expect(explanation).toContainText("whole seal");
    await expect(explanation).toContainText("broken seal");
    await expect(explanation).toBeInViewport({ ratio: 1 });
  });

  test("Unlit Door option explanations match the dialogue body text size", async ({ page }) => {
    await playRoute(page, gameUrl("door-copy-size"), doorChoices("kind", "remembered-name"), { inViewport: true });
    const dialogue = page.locator(".episode-one-ending__recall");
    const dialogueSize = await dialogue.evaluate((element) => getComputedStyle(element).fontSize);
    // #3372 AC-5: the dialogue body itself is at least 14px, so equality also meets the floor.
    expect(Number.parseFloat(dialogueSize)).toBeGreaterThanOrEqual(14);
    const consequences = page.locator(".maud-bell-archive__door-consequence");
    await expect(consequences).toHaveCount(3);
    for (let index = 0; index < 3; index += 1) {
      await expect
        .poll(() => consequences.nth(index).evaluate((element) => getComputedStyle(element).fontSize))
        .toBe(dialogueSize);
    }
  });
});

function gameUrl(name: string): string {
  const token = `${name}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `/aftersign/?slot=${token}&player=${token}`;
}

async function tap(page: Page, selector: string): Promise<void> {
  const control = page.locator(selector);
  await expect(control).toBeVisible({ timeout: WAIT });
  await control.tap();
}
