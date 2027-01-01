import { expect, test, type Page } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { actThreeChildChoice } from "./helpers/routes";
import { PHONE, TEST_TIMEOUT, WAIT, tapVisible } from "./helpers/actTwoContinuation";

const FOLLOW = "Follow the Child";
const DECLINE = "Decline and stay";
const EPISODE_TWO_COMPLETE =
  "You have reached the end of Episode 2, and your progress is saved. Episode 3 will continue this story.";
const ENDING = '[data-episode-three-ending="true"]';

async function reachFinale(page: Page, slot: string, firstDoorChoice: "read-name" | "pocket-unread" = "read-name") {
  const url = `/aftersign/?slot=${slot}&player=${slot}`;
  await playRoute(page, url, actThreeChildChoice("blunt", "archive-decoy", "keep-official-record", "take", firstDoorChoice), { inViewport: true });
  await expect(page.getByRole("button", { name: FOLLOW })).toBeVisible({ timeout: WAIT });
  return url;
}

async function choose(
  page: Page,
  choice: "follow" | "decline",
  slot: string,
  firstDoorChoice: "read-name" | "pocket-unread" = "read-name",
) {
  const url = await reachFinale(page, slot, firstDoorChoice);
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

  test("shows the Episode 2 ending up front, before any courier-control tap", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const { opening } = await choose(page, "follow", `episode-three-ending-first-${Date.now()}`);
    const control = opening.getByRole("button", { name: "Meet the courier at the lamp" });
    await expect(control).toBeVisible();
    // No courier tap yet: the ending is already stated and on screen.
    await expect(page.locator(ENDING)).toHaveCount(1);
    await expect(page.locator(ENDING)).toHaveText(EPISODE_TWO_COMPLETE);
    await expect(page.locator(ENDING)).toBeVisible();
    await expect(opening.locator('[data-episode-three-control-outcome="follow"]')).toHaveText("");
    // No copy promises a playable Episode 3 below the finale.
    await expect(page.locator("body")).not.toContainText("Episode 3 begins below");
    await expect(page.locator("body")).not.toContainText("Episode 3 is not available yet.");
  });

  test("keeps a single, consistent ending after a visible lamp-control tap", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const { opening } = await choose(page, "follow", `episode-three-follow-${Date.now()}`);
    const control = opening.getByRole("button", { name: "Meet the courier at the lamp" });
    await tapVisible(page, control);
    await expect(page.locator('[data-episode-two-completion-title="true"]')).toHaveText("Episode 2 finale");
    await expect(opening.locator('[data-episode-three-control-outcome="follow"]')).toHaveText(
      "The courier sets a fresh letter beneath the lamp. Its address is waiting for your next delivery.",
    );
    await expect(page.locator(ENDING)).toHaveCount(1);
    await expect(page.locator(ENDING)).toHaveText(EPISODE_TWO_COMPLETE);
    await expect(page.locator("body")).not.toContainText("Episode 3 begins below");
    await expect(page.locator("body")).not.toContainText("Episode 3 is not available yet.");
    await expect(control).toBeDisabled();
  });

  test("marks the decline continuation unavailable without inventing a choice", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const { opening } = await choose(page, "decline", `episode-three-decline-${Date.now()}`);
    const control = opening.getByRole("button", { name: "Meet the courier at the desk" });
    await tapVisible(page, control);
    await expect(opening.locator('[data-episode-three-control-outcome="decline"]')).toHaveText(/The courier places a fresh letter on the return desk/);
    await expect(page.locator(ENDING)).toHaveText(EPISODE_TWO_COMPLETE);
    await expect(opening).not.toContainText("chose to share");
    await expect(control).toBeDisabled();
  });

  test("opens distinct named Night Post scenes that recall both stored choices by visible phone taps", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    const follow = await choose(page, "follow", `episode-three-io-follow-${Date.now()}`, "read-name");
    await expect(follow.opening.locator('[data-episode-three-location="read-name-follow"]')).toHaveText("Night Post — lamp window");
    await expect(follow.opening.locator('[data-episode-three-io-choice="follow"]')).toHaveText(/read the name on the letter\. You chose to follow the Child/);
    const decline = await choose(page, "decline", `episode-three-io-decline-${Date.now()}`, "pocket-unread");
    await expect(decline.opening.locator('[data-episode-three-location="pocket-unread-decline"]')).toHaveText("Night Post — quiet corridor desk");
    await expect(decline.opening.locator('[data-episode-three-io-choice="decline"]')).toHaveText(/pocketed the letter unread\. You chose to decline the Child/);
  });

  test("shows the pocketed-letter next delivery after each Child answer by visible phone taps", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    const follow = await choose(page, "follow", `episode-three-pocket-follow-${Date.now()}`, "pocket-unread");
    await tapVisible(page, follow.opening.getByRole("button", { name: "Meet the courier at the lamp" }));
    await expect(follow.opening.locator('[data-episode-three-control-outcome="follow"]')).toHaveText(
      "The courier hangs a sealed letter on the rack. Its address is waiting for your next delivery.",
    );
    const decline = await choose(page, "decline", `episode-three-pocket-decline-${Date.now()}`, "pocket-unread");
    await tapVisible(page, decline.opening.getByRole("button", { name: "Meet the courier at the desk" }));
    await expect(decline.opening.locator('[data-episode-three-control-outcome="decline"]')).toHaveText(
      "The courier leaves a sealed letter at the quiet corridor desk. Its address is waiting for your next delivery.",
    );
  });

  test("restores the selected Episode 3 Child opening after reload", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const { url } = await choose(page, "decline", `episode-three-reload-${Date.now()}`);
    await page.reload({ waitUntil: "load" });
    await expect(page.locator('[data-episode-three-opening-id="episode-three-child-decline-opening"]')).toBeVisible({ timeout: WAIT });
    await expect(page.locator('[data-episode-three-io-choice="decline"]')).toContainText("read the name on the letter. You chose to decline the Child");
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
