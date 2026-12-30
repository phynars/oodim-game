import { expect, test } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { actOneEnd } from "./helpers/routes";
import { recordSaveRequests, waitForLandedClear } from "./helpers/saveRequests";
import { expectVisibleInViewport, tapVisible, tap, WAIT, TEST_TIMEOUT, CONTINUE_TO_ACT_TWO, PHONE } from "./helpers/actTwoContinuation";

test.describe("Act I end-card Act II continuation (#3054)", () => {
  test.use(PHONE);

  test("labels the Episode 2 replay as returning to the Act II question", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    const id = Date.now();
    const url = `/aftersign/?slot=act-two-replay-label-${id}&player=e2e-${id}`;
    await playRoute(page, url, actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"), { inViewport: true });
    await tap(page, CONTINUE_TO_ACT_TWO);
    const opening = page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]');
    await tapVisible(page, opening.getByRole("button", { name: /I know where to begin/ }));
    await tapVisible(page, opening.getByRole("button", { name: "Enter the first door" }));
    await tapVisible(page, page.getByRole("button", { name: "Step through the first door" }));
    await tapVisible(page, page.getByRole("button", { name: "Read the name on the letter" }));
    await tapVisible(page, page.getByRole("button", { name: "Carry the letter into Act III" }));
    await tapVisible(page, page.getByRole("button", { name: "Hand the clerk the letter you read" }));
    await tapVisible(page, page.getByRole("button", { name: "Follow the Child" }));
    await expect(page.locator('[data-episode-two-completion-title="true"]')).toHaveText("Episode 2 finale", { timeout: WAIT });

    const replay = page.locator('[data-episode-two-next-beat="true"]')
      .getByRole("button", { name: "Replay Act II question (rewinds)" });
    await tapVisible(page, replay);
    await expect(opening).toContainText("Unaddressed Child: Where do you begin?", { timeout: WAIT });
  });

  test("replays Act II once after an overlay tap and closing Release notes at 390x844 (#3586)", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const id = Date.now();
    const url = `/aftersign/?slot=act-two-replay-release-notes-${id}&player=e2e-${id}`;
    await playRoute(page, url, actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"), { inViewport: true });
    await tap(page, CONTINUE_TO_ACT_TWO);
    const opening = page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]');
    await tapVisible(page, opening.getByRole("button", { name: /I know where to begin/ }));
    await tapVisible(page, opening.getByRole("button", { name: "Enter the first door" }));

    const replay = page.locator('[data-episode-two-next-beat="true"]').getByRole("button", { name: "Replay Act II question (rewinds)" });
    await replay.scrollIntoViewIfNeeded();
    const replayBox = await replay.boundingBox();
    expect(replayBox, "Replay the Child's question needs an on-screen tap target").not.toBeNull();
    const replayTap = { x: replayBox!.x + replayBox!.width / 2, y: replayBox!.y + replayBox!.height / 2 };

    const trigger = page.getByRole("button", { name: "Release notes", exact: true });
    await tapVisible(page, trigger);
    const dialog = page.getByRole("dialog", { name: "Release notes" });
    await expect(dialog).toBeVisible({ timeout: WAIT });
    await page.mouse.move(195, 700);
    await page.mouse.down();
    await page.mouse.move(195, 300, { steps: 8 });
    await page.mouse.up();
    await page.touchscreen.tap(replayTap.x, replayTap.y);
    await expect(dialog).toBeVisible();
    await expect(page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]')).toHaveCount(0);

    await tapVisible(page, dialog.getByRole("button", { name: "Close release notes" }));
    await expect(dialog).toBeHidden({ timeout: WAIT });
    // #3586 review F2: the reported first post-close Replay tap re-opening
    // Release notes would need that tap to land on the fixed trigger. Measure
    // Replay again after close (scroll / layout shift) and check what sits at
    // its centre, then tap there once.
    const replayAfterClose = await replay.boundingBox();
    expect(replayAfterClose, "Replay the Child's question needs an on-screen tap target after close").not.toBeNull();
    const afterCloseTap = {
      x: replayAfterClose!.x + replayAfterClose!.width / 2,
      y: replayAfterClose!.y + replayAfterClose!.height / 2,
    };
    expect(await page.evaluate(({ x, y }) => {
      const hit = document.elementFromPoint(x, y);
      return hit?.closest('[data-act-two-continuation="replay-act-two"]') ? "replay" : hit?.id || hit?.tagName || null;
    }, afterCloseTap), "the post-close Replay tap point must hit Replay, not the Release notes trigger").toBe("replay");
    await page.touchscreen.tap(afterCloseTap.x, afterCloseTap.y);
    await expect(page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]'))
      .toContainText("Unaddressed Child: Where do you begin?", { timeout: WAIT });
    await expect(dialog).toBeHidden();
  });

  test("Start fresh after Enter the first door asks the Unaddressed Child again (PR #3412 F1)", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    const id = Date.now();
    const saves = recordSaveRequests(page);
    const url = `/aftersign/?slot=act-two-fresh-${id}&player=e2e-${id}`;
    await playRoute(page, url, actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"), { inViewport: true });
    await tap(page, CONTINUE_TO_ACT_TWO);
    const opening = page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]');
    await tapVisible(page, opening.getByRole("button", { name: /I know where to begin/ }));
    await tapVisible(page, opening.getByRole("button", { name: "Enter the first door" }));
    const ending = page.locator('[data-episode-two-next-beat="true"]');
    await expect(ending).toContainText("End of Episode 2, Act II", { timeout: WAIT });
    await expect(ending).not.toContainText(/end of Episode 2 for now|no further story/i);

    const clearsBefore = saves.landedClears;
    await tapVisible(page, page.locator("#resetButton"));
    await expect(page.locator("#resetButton")).toHaveText("Confirm start fresh");
    await expect(page.locator("#resetWarning")).toHaveText("This erases your progress and resets your sound setting");
    await expectVisibleInViewport(page, page.locator("#resetWarning"));
    expect(saves.landedClears, "arming Start fresh must not erase progress").toBe(clearsBefore);
    await tap(page, "#resetButton");
    await waitForLandedClear(page, saves, clearsBefore);
    await expect(page.locator('[data-episode-two-next-beat="true"]')).toHaveCount(0, { timeout: WAIT });
    const flag = await page.evaluate(
      () => (window as unknown as { __game?: { story?: { episodeTwoActTwoContinued?: unknown } } })
        .__game?.story?.episodeTwoActTwoContinued,
    );
    expect(flag === true, "Start fresh must clear episodeTwoActTwoContinued").toBe(false);

    // Replay to the Act II opening on the same slot with real taps.
    await page.goto(url, { waitUntil: "load" });
    await playRoute(page, url, actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"), { inViewport: true });
    await tap(page, CONTINUE_TO_ACT_TWO);
    await expect(opening).toBeVisible({ timeout: WAIT });
    await expect(page.locator('[data-episode-two-next-beat="true"]')).toHaveCount(0);
    await expect(opening).toContainText("Unaddressed Child: Where do you begin?");
    await expectVisibleInViewport(page, opening.getByRole("button", { name: /I know where to begin/ }));
  });

  for (const answer of ["take", "refuse"] as const) {
    test(`restores each selected Act II opening after reload (${answer})`, async ({ page }) => {
      test.setTimeout(TEST_TIMEOUT);
      const id = Date.now();
      await playRoute(page, `/aftersign/?slot=act-two-reload-${answer}-${id}&player=e2e-${id}`, actOneEnd("blunt", "archive-decoy", "keep-official-record", answer), { inViewport: true });
      await tap(page, CONTINUE_TO_ACT_TWO);
      await expect(page.locator(`[data-act-two-opening-id="episode-two-act-two-${answer}-opening"]`)).toBeVisible({ timeout: WAIT });
      await page.reload({ waitUntil: "load" });
      await expect(page.locator(`[data-act-two-opening-id="episode-two-act-two-${answer}-opening"]`)).toBeVisible({ timeout: WAIT });
    });
  }
});
