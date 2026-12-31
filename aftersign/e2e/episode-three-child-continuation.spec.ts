import { expect, test, type Page } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { actThreeChildChoice } from "./helpers/routes";
import { PHONE, TEST_TIMEOUT, WAIT, tapVisible } from "./helpers/actTwoContinuation";

const FOLLOW = "Follow the Child";
const DECLINE = "Decline and stay";
const EPISODE_TWO_COMPLETE = "Episode 2 is complete and your progress is saved. Episode 3 begins below.";

async function reachFinale(page: Page, slot: string) {
  const url = `/aftersign/?slot=${slot}&player=${slot}`;
  await playRoute(page, url, actThreeChildChoice("blunt", "archive-decoy", "keep-official-record", "take", "read-name"), { inViewport: true });
  await expect(page.getByRole("button", { name: FOLLOW })).toBeVisible({ timeout: WAIT });
  return url;
}

async function choose(page: Page, choice: "follow" | "decline", slot: string) {
  const url = await reachFinale(page, slot);
  await tapVisible(page, page.getByRole("button", { name: choice === "follow" ? FOLLOW : DECLINE }));
  const opening = page.locator(`[data-episode-three-opening-id="episode-three-child-${choice}-opening"]`);
  await expect(opening).toBeVisible({ timeout: WAIT });
  return { url, opening };
}

test.describe("Episode 3 Child continuation (#3766)", () => {
  test.use(PHONE);

  test("shows separate Child follow and decline controls at the Episode 2 finale", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    await reachFinale(page, `episode-three-controls-${Date.now()}`);
    await expect(page.getByRole("button", { name: FOLLOW })).toBeVisible();
    await expect(page.getByRole("button", { name: DECLINE })).toBeVisible();
    // Before the answer no Episode 3 opening exists; the tap creates it.
    await expect(page.locator("[data-episode-three-opening-id]")).toHaveCount(0);
    await tapVisible(page, page.getByRole("button", { name: FOLLOW }));
    await expect(page.locator('[data-episode-three-opening-id="episode-three-child-follow-opening"]')).toBeVisible({ timeout: WAIT });
    // The finale no longer claims there is no further story.
    await expect(page.locator('[data-act-three-continuation="content-complete"]')).toHaveText(EPISODE_TWO_COMPLETE);
    await expect(page.getByText(/No further story/)).toHaveCount(0);
  });

  test("marks the follow continuation as saved and pending without inventing a choice", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const { opening } = await choose(page, "follow", `episode-three-follow-${Date.now()}`);
    const control = opening.getByRole("button", { name: "Enter the next door" });
    await tapVisible(page, control);
    await expect(opening.locator('[data-episode-three-control-outcome="follow"]')).toHaveText("You followed the Child to the next door. Your progress is saved; Episode 3 continues in a future drop.");
    await expect(opening).not.toContainText("chose to share");
    await expect(control).toBeDisabled();
  });

  test("marks the decline continuation as saved and pending without inventing a choice", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const { opening } = await choose(page, "decline", `episode-three-decline-${Date.now()}`);
    const control = opening.getByRole("button", { name: "Walk the quiet corridor" });
    await tapVisible(page, control);
    await expect(opening.locator('[data-episode-three-control-outcome="decline"]')).toHaveText("You declined the Child and kept the quiet corridor. Your progress is saved; Episode 3 continues in a future drop.");
    await expect(opening).not.toContainText("chose to share");
    await expect(control).toBeDisabled();
  });

  test("keeps Io recall bounded to the selected Child answer", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    for (const [choice, expected, absent] of [
      ["follow", "Io: You chose to follow the Child. The next door is open.", "decline the Child"],
      ["decline", "Io: You chose to decline the Child. The corridor is yours to keep.", "follow the Child"],
    ] as const) {
      const { opening } = await choose(page, choice, `episode-three-io-${choice}-${Date.now()}`);
      await expect(opening.locator(`[data-episode-three-io-choice="${choice}"]`)).toHaveText(expected);
      await expect(opening).not.toContainText(absent);
    }
  });

  test("restores the selected Episode 3 Child opening after reload", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const { url } = await choose(page, "decline", `episode-three-reload-${Date.now()}`);
    await page.reload({ waitUntil: "load" });
    await expect(page.locator('[data-episode-three-opening-id="episode-three-child-decline-opening"]')).toBeVisible({ timeout: WAIT });
    await expect(page.locator('[data-episode-three-io-choice="decline"]')).toContainText("You chose to decline the Child");
    await expect(page).toHaveURL(url);
  });

  test("reaches both Child continuations by visible 390x844 taps", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    for (const choice of ["follow", "decline"] as const) {
      const { opening } = await choose(page, choice, `episode-three-phone-${choice}-${Date.now()}`);
      await expect(opening).toBeInViewport();
    }
  });
});
