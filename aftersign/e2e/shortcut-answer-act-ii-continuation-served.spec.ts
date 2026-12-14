import { expect, test } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { actOneEnd } from "./helpers/routes";
import { recordSaveRequests, waitForLandedSave } from "./helpers/saveRequests";

const WAIT = 15_000;
const TEST_TIMEOUT = 90_000;
const CONTINUE_TO_ACT_TWO = '[data-episode-two-next-step="act-two-continuation"]';

test.describe("Shortcut-answer Act II continuation (#3488)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("take shortcut answer continues through the visible Act II control", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const id = Date.now();
    const saves = recordSaveRequests(page);
    await playRoute(
      page,
      `/aftersign/?slot=shortcut-act-two-take-${id}&player=e2e-${id}`,
      actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"),
      { inViewport: true },
    );

    const continueButton = page.getByRole("button", { name: "Continue to Act II" });
    await expect(continueButton).toBeInViewport({ ratio: 1 });
    await continueButton.tap({ timeout: WAIT });
    await waitForLandedSave(saves, "episode-two-act-two-take-opening");

    await expect(page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]'))
      .toBeVisible({ timeout: WAIT });
    await expect.poll(() => page.evaluate(
      () => (window as unknown as { __game?: { scene?: { beat?: unknown } } })
        .__game?.scene?.beat,
    )).toBe("episode-two-act-two-take-opening");
  });

  test("refuse shortcut answer restores its Act II opening after reload", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const id = Date.now();
    const saves = recordSaveRequests(page);
    const url = `/aftersign/?slot=shortcut-act-two-refuse-${id}&player=e2e-${id}`;
    await playRoute(
      page,
      url,
      actOneEnd("blunt", "archive-decoy", "keep-official-record", "refuse"),
      { inViewport: true },
    );

    const continueButton = page.getByRole("button", { name: "Continue to Act II" });
    await expect(continueButton).toBeInViewport({ ratio: 1 });
    await continueButton.tap({ timeout: WAIT });
    await waitForLandedSave(saves, "episode-two-act-two-refuse-opening");
    await expect(page.locator('[data-act-two-opening-id="episode-two-act-two-refuse-opening"]'))
      .toBeVisible({ timeout: WAIT });

    await page.reload({ waitUntil: "load" });
    await expect(page.locator('[data-act-two-opening-id="episode-two-act-two-refuse-opening"]'))
      .toBeVisible({ timeout: WAIT });
    await expect(page.locator('[data-ending-id="episode-two-act-one"]')).toHaveCount(0);
  });

  test("Act II opening retains the answer that selected it", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const id = Date.now();
    await playRoute(
      page,
      `/aftersign/?slot=shortcut-act-two-answer-${id}&player=e2e-${id}`,
      actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"),
      { inViewport: true },
    );

    const continueButton = page.getByRole("button", { name: "Continue to Act II" });
    await expect(continueButton).toBeInViewport({ ratio: 1 });
    await continueButton.tap({ timeout: WAIT });

    const opening = page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]');
    await expect(opening).toBeVisible({ timeout: WAIT });
    await expect(opening).toHaveAttribute("data-niko-shortcut-answer", "take");
    await expect.poll(() => page.evaluate(
      () => (window as unknown as { __game?: { story?: { nikoShortcutAnswer?: unknown } } })
        .__game?.story?.nikoShortcutAnswer,
    )).toBe("take");
  });
});
