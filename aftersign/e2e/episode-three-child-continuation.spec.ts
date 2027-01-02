import { expect, test, type Page } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { actThreeChildChoice } from "./helpers/routes";
import { PHONE, TEST_TIMEOUT, WAIT, tapVisible } from "./helpers/actTwoContinuation";

const FOLLOW = "Follow the Child";
const DECLINE = "Decline and stay";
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

  test("replaces the Episode 2 finale after visible follow and decline taps", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    for (const choice of ["follow", "decline"] as const) {
      const { opening } = await choose(page, choice, `episode-three-replace-${choice}-${Date.now()}`);
      await tapVisible(page, opening.getByRole("button", { name: choice === "follow" ? "Meet the courier at the lamp" : "Meet the courier at the desk" }));
      const sceneId = choice === "follow" ? "episode-three-follow-lamp" : "episode-three-decline-return-desk";
      const scene = page.locator(`[data-episode-three-scene-id="${sceneId}"]`);
      await expect(scene.getByRole("heading", { name: /Episode 3/ })).toBeVisible({ timeout: WAIT });
      await expect(page.locator('[data-episode-two-completion-title="true"]')).toHaveCount(0);
      await expect(scene).not.toContainText(/Coming soon|is coming/);
    }
  });

  test("replaces the finale with a distinct Episode 3 scene after a visible lamp-control tap", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const { opening } = await choose(page, "follow", `episode-three-follow-${Date.now()}`);
    await tapVisible(page, opening.getByRole("button", { name: "Meet the courier at the lamp" }));
    const scene = page.locator('[data-episode-three-scene-id="episode-three-follow-lamp"]');
    await expect(scene.getByRole("heading", { name: /Episode 3/ })).toBeVisible();
    await expect(page.locator('[data-episode-two-completion-title="true"]')).toHaveCount(0);
    await expect(scene).not.toContainText(/Coming soon|is coming/);
  });

  test("gives decline a distinct Episode 3 scene", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const { opening } = await choose(page, "decline", `episode-three-decline-${Date.now()}`);
    await tapVisible(page, opening.getByRole("button", { name: "Meet the courier at the desk" }));
    await expect(page.locator('[data-episode-three-scene-id="episode-three-decline-return-desk"]')).toBeVisible({ timeout: WAIT });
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

  test("opens distinct pocketed-letter Episode 3 scene ids by visible phone taps", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    const follow = await choose(page, "follow", `episode-three-pocket-follow-${Date.now()}`, "pocket-unread");
    await tapVisible(page, follow.opening.getByRole("button", { name: "Meet the courier at the lamp" }));
    await expect(page.locator('[data-episode-three-scene-id="episode-three-follow-sealed-letter-rack"]')).toBeVisible({ timeout: WAIT });
    const decline = await choose(page, "decline", `episode-three-pocket-decline-${Date.now()}`, "pocket-unread");
    await tapVisible(page, decline.opening.getByRole("button", { name: "Meet the courier at the desk" }));
    await expect(page.locator('[data-episode-three-scene-id="episode-three-decline-quiet-corridor-desk"]')).toBeVisible({ timeout: WAIT });
  });

  test("enters and restores a distinct Episode 3 scene from visible finale controls", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const slot = `episode-three-scene-${Date.now()}`;
    const { url, opening } = await choose(page, "follow", slot);
    await tapVisible(page, opening.getByRole("button", { name: "Meet the courier at the lamp" }));
    const scene = page.locator('[data-episode-three-scene-id="episode-three-follow-lamp"]');
    await expect(scene).toBeVisible({ timeout: WAIT });
    await expect(scene.getByRole("heading", { name: /Episode 3/ })).toBeVisible();
    await expect(page.locator('[data-episode-two-completion-title]')).toHaveCount(0);
    await expect(scene).not.toContainText(/Coming soon|is coming/);
    await tapVisible(page, scene.getByRole("button", { name: "Read the courier's fresh letter" }));
    await expect(scene.locator('[data-episode-three-next-beat]')).toHaveText("The courier marks the address for the road ahead.");
    // #3812 AC4: the first tap gives new text AND a new, enabled control;
    // no "to be continued" marker yet.
    const setOut = scene.getByRole("button", { name: "Set out for the marked address" });
    await expect(setOut).toBeVisible();
    await expect(setOut).toBeEnabled();
    await expect(scene.getByRole("button", { name: "Read the courier's fresh letter" })).toHaveCount(0);
    await expect(scene.locator('[data-episode-three-to-be-continued="true"]')).toHaveCount(0);
    await tapVisible(page, setOut);
    await expect(scene.locator('[data-episode-three-next-beat]')).toHaveText("You tuck the letter away and step toward the marked address.");
    // The terminal beat must name the end and label the whole-game restart honestly:
    // with the old label, this assertion fails even though the reset implementation remains.
    const ending = scene.locator('[data-episode-three-to-be-continued="true"]');
    await expect(ending).toHaveText("End of the playable story — the next delivery is not playable yet.Start a new game");
    await expect(ending).toBeInViewport();
    await expect(scene.locator("button:disabled")).toHaveCount(0);
    // The only control left is the real whole-game restart.
    const freshStart = ending.getByRole("button", { name: "Start a new game" });
    await expect(scene.getByRole("button")).toHaveCount(1);
    await expect(freshStart).toBeVisible();
    await expect(freshStart).toBeEnabled();
    // Before the tap, a reload of this same save restores Episode 3.
    await page.goto(url);
    const restored = page.locator('[data-episode-three-scene-id="episode-three-follow-lamp"]');
    await expect(restored).toBeVisible({ timeout: WAIT });
    await tapVisible(page, restored.getByRole("button", { name: "Read the courier's fresh letter" }));
    await tapVisible(page, restored.getByRole("button", { name: "Set out for the marked address" }));
    // The visible whole-game restart must clear the run, not merely navigate.
    // Same slot, same player id: Episode 3 must be gone live AND after a reload.
    await tapVisible(page, restored.getByRole("button", { name: "Start a new game" }));
    const storyState = () => page.evaluate(() => {
      const story = (window as unknown as { __game?: { story?: Record<string, unknown> } }).__game?.story ?? {};
      return {
        episodeThreeSceneId: story.episodeThreeSceneId ?? null,
        childChoice: story.episodeTwoActThreeChildChoice ?? null,
        actOneEnded: story.episodeTwoActOneEnded === true,
      };
    });
    const fresh = { episodeThreeSceneId: null, childChoice: null, actOneEnded: false };
    await expect(page.locator("[data-episode-three-scene-id]")).toHaveCount(0, { timeout: WAIT });
    await expect(page.locator('[data-episode-two-next-beat="true"]')).toHaveCount(0);
    await expect.poll(storyState, { timeout: WAIT }).toEqual(fresh);
    await page.goto(url);
    await expect.poll(
      () => page.evaluate(() => Boolean((window as unknown as { __game?: { scene?: { ready?: boolean } } }).__game?.scene?.ready)),
      { timeout: WAIT },
    ).toBe(true);
    await expect(page.locator("[data-episode-three-scene-id]")).toHaveCount(0);
    await expect(page.locator('[data-episode-two-next-beat="true"]')).toHaveCount(0);
    await expect.poll(storyState, { timeout: WAIT }).toEqual(fresh);
  });

  test("reaches both Child continuations by visible 390x844 taps", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    for (const choice of ["follow", "decline"] as const) {
      const { opening } = await choose(page, choice, `episode-three-phone-${choice}-${Date.now()}`);
      await expect(opening).toBeInViewport();
    }
  });
});
