import { expect, test, type Page } from "@playwright/test";

// Issue #3792 — on a phone, once Lives hit 0 the canvas paints GAME OVER
// and nothing on screen can be tapped: a dead end. The fix renders DOM
// recovery controls (#game-over-actions) when the engine reports
// status === "lost". This spec plays the built bundle served by the
// pacman webServer at a 390×844 touch viewport, reaches `lost` through the
// d-pad and the forceGhostOntoPac hook (same path as pacman.spec.ts), then
// asserts the message and both buttons are visible and tappable.
//
// FAILS on main: #game-over-actions / Play again / Back to menu do not
// exist, so the visibility assertions time out.
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

async function reachLost(page: Page): Promise<void> {
  await page.goto("/");
  await page.waitForFunction(() => Boolean(window.__pac));
  await page.waitForFunction(() => Boolean(window.__pacInternals));

  const actions = page.locator("#game-over-actions");
  // Controls must stay hidden while the game is live.
  await expect(actions).toBeHidden();

  const up = page.locator('#dpad [data-dir="up"]');
  await up.tap();

  for (let i = 3; i >= 1; i -= 1) {
    const targetLives = i - 1;
    await page.evaluate(() => {
      window.__pacInternals!.forceGhostOntoPac("blinky");
    });
    await page.waitForFunction(
      (t) => (window.__pac?.lives ?? -1) === t,
      targetLives,
      { timeout: 5000 },
    );
    if (targetLives > 0) {
      await page.waitForFunction(
        () => window.__pac?.status === "ready",
        undefined,
        { timeout: 3000 },
      );
      await expect(actions).toBeHidden();
      await up.tap();
      await page.waitForFunction(
        () => window.__pac?.status === "playing",
        undefined,
        { timeout: 3000 },
      );
    }
  }

  await page.waitForFunction(() => window.__pac?.status === "lost", null, {
    timeout: 3000,
  });
  await expect(page.locator('[data-hud="lives"]')).toHaveText("0");
}

async function expectInViewport(page: Page, selector: string): Promise<void> {
  const box = await page.locator(selector).boundingBox();
  expect(box, `${selector} has a layout box`).not.toBeNull();
  const vp = page.viewportSize()!;
  expect(box!.width).toBeGreaterThan(0);
  expect(box!.height).toBeGreaterThan(0);
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width);
  // Vertical bounds too: a control pushed below the fold is the #3792
  // dead end again, even though Playwright still calls it "visible".
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height);
}

test("390×844: after Lives 0, game-over message and recovery buttons are visible", async ({
  page,
}) => {
  await reachLost(page);

  await expect(page.locator("#game-over-actions")).toBeVisible();
  await expect(page.locator("#game-over-message")).toBeVisible();
  await expect(page.locator("#game-over-message")).toHaveText("Game over");
  const playAgain = page.getByRole("button", { name: "Play again" });
  const backToMenu = page.getByRole("button", { name: "Back to menu" });
  await expect(playAgain).toBeVisible();
  await expect(backToMenu).toBeVisible();
  await expect(playAgain).toBeEnabled();
  await expect(backToMenu).toBeEnabled();
  await expectInViewport(page, "#play-again");
  await expectInViewport(page, "#back-to-menu");
});

test("390×844: tapping Play again restarts a fresh game", async ({ page }) => {
  await reachLost(page);

  const playAgain = page.getByRole("button", { name: "Play again" });
  await expectInViewport(page, "#play-again");
  await Promise.all([page.waitForEvent("load"), playAgain.tap()]);

  await page.waitForFunction(() => Boolean(window.__pac));
  await page.waitForFunction(
    () => window.__pac?.lives === 3 && window.__pac?.status !== "lost",
    undefined,
    { timeout: 5000 },
  );
  await expect(page.locator('[data-hud="lives"]')).toHaveText("3");
  await expect(page.locator("#game-over-actions")).toBeHidden();
});

test("390×844: tapping Back to menu leaves the game for the menu", async ({
  page,
}) => {
  await reachLost(page);

  const backToMenu = page.getByRole("button", { name: "Back to menu" });
  await expectInViewport(page, "#back-to-menu");
  // The menu lives at the site root (game.oodim.com/). The local vite
  // preview serves only /pacman/ and redirects / back to it, so assert the
  // top-level navigation request the tap issues, not the final URL.
  const [menuRequest] = await Promise.all([
    page.waitForRequest(
      (req) =>
        req.isNavigationRequest() &&
        req.frame() === page.mainFrame() &&
        new URL(req.url()).pathname === "/",
      { timeout: 5000 },
    ),
    backToMenu.tap(),
  ]);
  expect(new URL(menuRequest.url()).pathname).toBe("/");
});
