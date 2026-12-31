import { expect, test, type Page } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { actThreeChildChoice } from "./helpers/routes";
import { PHONE, TEST_TIMEOUT, WAIT, tapVisible } from "./helpers/actTwoContinuation";

const FOLLOW = "Follow the Child";
const DECLINE = "Decline and stay";
const EPISODE_TWO_COMPLETE = "Episode 2 is complete and your progress is saved. Episode 3 begins below.";

async function reachFinale(page: Page, slot: string, firstDoorChoice: "read-name" | "pocket-unread" = "read-name") {
  const url = `/aftersign/?slot=${slot}&player=${slot}`;
  await playRoute(page, url, actThreeChildChoice("blunt", "archive-decoy", "keep-official-record", "take", firstDoorChoice), { inViewport: true });
  await expect(page.getByRole("button", { name: FOLLOW })).toBeVisible({ timeout: WAIT });
  return url;
}

async function choose(page: Page, choice: "follow" | "decline", slot: string, firstDoorChoice: "read-name" | "pocket-unread" = "read-name") {
  const url = await reachFinale(page, slot, firstDoorChoice);
  await tapVisible(page, page.getByRole("button", { name: choice === "follow" ? FOLLOW : DECLINE }));
  const opening = page.locator(`[data-episode-three-opening-id="episode-three-child-${choice}-opening"]`);
  await expect(opening).toBeVisible({ timeout: WAIT });
  return { url, opening };
}

test.describe("Episode 3 opening (#3785)", () => {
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

  test("opens the Night Post after follow with a visible next step", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const { opening } = await choose(page, "follow", `episode-three-follow-${Date.now()}`);
    const control = opening.getByRole("button", { name: "Enter the Night Post" });
    await expect(opening.locator('[data-episode-three-location="true"]')).toHaveText("Night Post — Lamp Window");
    await tapVisible(page, control);
    await expect(opening.locator('[data-episode-three-control-outcome="follow"]')).toContainText("The Child opens the Night Post's lamp-window door.");
    await expect(control).toBeDisabled();
  });

  test("opens a distinct quiet-corridor location after decline", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const { opening } = await choose(page, "decline", `episode-three-decline-${Date.now()}`);
    const control = opening.getByRole("button", { name: "Walk into the corridor" });
    await expect(opening.locator('[data-episode-three-location="true"]')).toHaveText("Quiet Corridor — Registry Arch");
    await tapVisible(page, control);
    await expect(opening.locator('[data-episode-three-control-outcome="decline"]')).toContainText("You walk beneath the Registry Arch.");
    await expect(control).toBeDisabled();
  });

  test("recalls both stored choices and changes the Episode 3 location", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    for (const [choice, firstDoorChoice, location, ioCopy] of [
      ["follow", "read-name", "Night Post — Lamp Window", "follow the Child after you chose to read the name on the letter"],
      ["decline", "pocket-unread", "Quiet Corridor — Unsent Alcove", "decline the Child after you chose to pocket it unread"],
    ] as const) {
      const { opening } = await choose(page, choice, `episode-three-io-${choice}-${Date.now()}`, firstDoorChoice);
      await expect(opening.locator('[data-episode-three-location="true"]')).toHaveText(location);
      await expect(opening.locator(`[data-episode-three-io-choice="${choice}"]`)).toContainText(ioCopy);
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
