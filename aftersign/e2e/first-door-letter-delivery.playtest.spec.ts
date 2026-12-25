import { expect, test } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { actOneEnd } from "./helpers/routes";
import { PHONE, CONTINUE_TO_ACT_TWO, TEST_TIMEOUT, WAIT, tap, tapVisible } from "./helpers/actTwoContinuation";

test.describe("First-door letter delivery (#3670)", () => {
  test.use(PHONE);

  const reachLetterChoice = async (page: import("@playwright/test").Page, branch: "read-name" | "pocket-unread") => {
    const id = `${branch}-${Date.now()}`;
    const url = `/aftersign/?slot=first-door-letter-${id}&player=e2e-${id}`;
    await playRoute(page, url, actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"), { inViewport: true });
    await tap(page, CONTINUE_TO_ACT_TWO);
    const opening = page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]');
    await tapVisible(page, opening.getByRole("button", { name: /I know where to begin/ }));
    await tapVisible(page, opening.getByRole("button", { name: "Enter the first door" }));
    await tapVisible(page, page.getByRole("button", { name: "Step through the first door" }));
    await tapVisible(page, page.getByRole("button", { name: branch === "read-name" ? "Read the name on the letter" : "Pocket it unread" }));
    return url;
  };

  test("shows Carry the letter into Act III after each letter choice", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    await reachLetterChoice(page, "read-name");
    await expect(page.getByRole("button", { name: "Carry the letter into Act III" })).toBeVisible({ timeout: WAIT });
    await expect(page.locator('[data-episode-two-ending-title="true"]')).toHaveCount(0);
  });

  test("renders the branch recipient, control label, and scene ID for read-name and pocket-unread", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    await reachLetterChoice(page, "read-name");
    await tapVisible(page, page.getByRole("button", { name: "Carry the letter into Act III" }));
    const readScene = page.locator('[data-act-three-scene-id="episode-two-act-three-read-name-delivery"]');
    await expect(readScene).toContainText("The Registry Clerk at the lamp window", { timeout: WAIT });
    await expect(readScene.getByRole("button", { name: "Hand the clerk the letter you read" })).toBeVisible();

    await reachLetterChoice(page, "pocket-unread");
    await tapVisible(page, page.getByRole("button", { name: "Carry the letter into Act III" }));
    const pocketScene = page.locator('[data-act-three-scene-id="episode-two-act-three-pocket-unread-delivery"]');
    await expect(pocketScene).toContainText("The Unaddressed Child", { timeout: WAIT });
    await expect(pocketScene.getByRole("button", { name: "Give the Child the sealed letter" })).toBeVisible();
  });

  test("saves entered and delivered scene ID after tapping delivery and restores the delivered scene", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const url = await reachLetterChoice(page, "read-name");
    await tapVisible(page, page.getByRole("button", { name: "Carry the letter into Act III" }));
    await tapVisible(page, page.getByRole("button", { name: "Hand the clerk the letter you read" }));
    await expect(page.locator('[data-act-three-reaction="read-name"]')).toHaveText("Registry Clerk: You read the name before you came. It's in your own hand, so I'll take it from you.", { timeout: WAIT });
    await expect.poll(() => page.evaluate(() => (window as unknown as { __game?: { story?: { episodeTwoActThreeEntered?: unknown; episodeTwoLetterDeliveredSceneId?: unknown } } }).__game?.story))
      .toMatchObject({ episodeTwoActThreeEntered: true, episodeTwoLetterDeliveredSceneId: "episode-two-act-three-read-name-delivery" });
    await page.goto(url, { waitUntil: "load" });
    await expect(page.locator('[data-act-three-scene-id="episode-two-act-three-read-name-delivery"]')).toBeVisible({ timeout: WAIT });
    await expect(page.locator('[data-act-three-reaction="read-name"]')).toHaveText("Registry Clerk: You read the name before you came. It's in your own hand, so I'll take it from you.");
  });

  test("renders only the tabled reaction line for the chosen branch", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    await reachLetterChoice(page, "pocket-unread");
    await tapVisible(page, page.getByRole("button", { name: "Carry the letter into Act III" }));
    await tapVisible(page, page.getByRole("button", { name: "Give the Child the sealed letter" }));
    const reaction = page.locator('[data-act-three-reaction="pocket-unread"]');
    await expect(reaction).toHaveText("Unaddressed Child: You kept the seal unbroken. Then the name arrives before it's read.", { timeout: WAIT });
    await expect(reaction).not.toContainText("Registry Clerk");
  });
});
