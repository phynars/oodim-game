import { expect, test, type Browser, type Page } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { actOneEnd } from "./helpers/routes";
import {
  PHONE,
  CONTINUE_TO_ACT_TWO,
  TEST_TIMEOUT,
  WAIT,
  tap,
  tapVisible,
  trackPendingSaves,
  closeAfterSavesSettle,
} from "./helpers/actTwoContinuation";

const READ_SCENE = "episode-two-act-three-read-name-delivery";
const POCKET_SCENE = "episode-two-act-three-pocket-unread-delivery";
const READ_REACTION = "Registry Clerk: You read the name before you came. It's in your own hand, so I'll take it from you.";
const POCKET_REACTION = "Unaddressed Child: You kept the seal unbroken. Then the name arrives before it's read.";
const SAVE_ROUTE = "**/aftersign/save/**";

test.describe("First-door letter delivery (#3670)", () => {
  test.use(PHONE);

  const reachLetterChoice = async (page: Page, branch: "read-name" | "pocket-unread") => {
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

  const storyOf = (page: Page) => page.evaluate(() => (window as unknown as {
    __game?: { story?: { episodeTwoActThreeEntered?: unknown; episodeTwoLetterDeliveredSceneId?: unknown } };
  }).__game?.story);

  const rejectSavePuts = (page: Page) => page.route(SAVE_ROUTE, async (route) => {
    if (route.request().method() === "PUT") await route.abort("failed");
    else await route.continue();
  });

  const freshPhonePage = async (browser: Browser) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    return { context, page: await context.newPage() };
  };

  test("shows Carry the letter into Act III after each letter choice", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    for (const branch of ["read-name", "pocket-unread"] as const) {
      await reachLetterChoice(page, branch);
      await expect(page.getByRole("button", { name: "Carry the letter into Act III" })).toBeVisible({ timeout: WAIT });
      await expect(page.locator('[data-episode-two-ending-title="true"]')).toHaveCount(0);
    }
  });

  test("opens a visible Act III heading when the letter is carried into Act III (#3696)", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    for (const branch of ["read-name", "pocket-unread"] as const) {
      await reachLetterChoice(page, branch);
      await expect(page.getByText("Episode 2 — Beyond the first door")).toBeVisible({ timeout: WAIT });
      await expect(page.locator('[data-act-three-title="true"]')).toHaveCount(0);
      await tapVisible(page, page.getByRole("button", { name: "Carry the letter into Act III" }));
      await expect(page.locator('[data-act-three-title="true"]')).toHaveText(/Act III/, { timeout: WAIT });
      await expect(page.getByText("Episode 2 — Beyond the first door")).toHaveCount(0);
    }
  });

  test("renders the branch recipient, control label, and scene ID for read-name and pocket-unread", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    await reachLetterChoice(page, "read-name");
    await tapVisible(page, page.getByRole("button", { name: "Carry the letter into Act III" }));
    const readScene = page.locator(`[data-act-three-scene-id="${READ_SCENE}"]`);
    await expect(readScene).toContainText("The Registry Clerk at the lamp window", { timeout: WAIT });
    await expect(readScene.getByRole("button", { name: "Hand the clerk the letter you read" })).toBeVisible();

    await reachLetterChoice(page, "pocket-unread");
    await tapVisible(page, page.getByRole("button", { name: "Carry the letter into Act III" }));
    const pocketScene = page.locator(`[data-act-three-scene-id="${POCKET_SCENE}"]`);
    await expect(pocketScene).toContainText("The Unaddressed Child", { timeout: WAIT });
    await expect(pocketScene.getByRole("button", { name: "Give the Child the sealed letter" })).toBeVisible();
  });

  test("shows a saved, finished state after each letter delivery", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    const branches = [
      { step: "read-name", control: "Hand the clerk the letter you read", reaction: READ_REACTION, scene: READ_SCENE },
      { step: "pocket-unread", control: "Give the Child the sealed letter", reaction: POCKET_REACTION, scene: POCKET_SCENE },
    ] as const;
    for (const { step, control, reaction, scene } of branches) {
      await reachLetterChoice(page, step);
      await tapVisible(page, page.getByRole("button", { name: "Carry the letter into Act III" }));
      await expect.poll(() => storyOf(page)).toMatchObject({ episodeTwoActThreeEntered: true, episodeTwoLetterDeliveredSceneId: null });
      await tapVisible(page, page.getByRole("button", { name: control }));
      await expect(page.locator(`[data-act-three-reaction="${step}"]`)).toHaveText(reaction, { timeout: WAIT });
      // #3705 — the end card now follows the Act III Follow/Decline answer.
      await expect(page.locator('[data-episode-two-completion-title="true"]')).toHaveCount(0);
      await tapVisible(page, page.getByRole("button", { name: "Follow the Child" }));
      await expect(page.locator('[data-episode-two-completion-title="true"]')).toHaveText("Episode 2 finale", { timeout: WAIT });
      await expect(page.locator('[data-act-three-continuation="content-complete"]'))
        .toHaveText("This is the final screen for Episode 2. There is no further interactive story yet; your progress is saved, and you can safely leave this page until a future episode continues from here.");
      await expect.poll(() => storyOf(page))
        .toMatchObject({ episodeTwoActThreeEntered: true, episodeTwoLetterDeliveredSceneId: scene });
    }
  });

  test("rolls back Act III entry and delivery when the authoritative save rejects", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    await reachLetterChoice(page, "read-name");
    const carry = page.getByRole("button", { name: "Carry the letter into Act III" });

    await rejectSavePuts(page);
    await tapVisible(page, carry);
    await expect(carry).toBeVisible({ timeout: WAIT });
    await expect(page.locator("[data-act-three-scene-id]")).toHaveCount(0);
    await expect.poll(() => storyOf(page)).toMatchObject({ episodeTwoActThreeEntered: false });
    await page.unroute(SAVE_ROUTE);

    await tapVisible(page, carry);
    const deliver = page.getByRole("button", { name: "Hand the clerk the letter you read" });
    await expect(deliver).toBeVisible({ timeout: WAIT });

    await rejectSavePuts(page);
    await tapVisible(page, deliver);
    await expect(deliver).toBeVisible({ timeout: WAIT });
    await expect(page.locator("[data-act-three-reaction]")).toHaveCount(0);
    await expect.poll(() => storyOf(page)).toMatchObject({ episodeTwoActThreeEntered: true, episodeTwoLetterDeliveredSceneId: null });
    await page.unroute(SAVE_ROUTE);

    await tapVisible(page, deliver);
    await expect(page.locator('[data-act-three-reaction="read-name"]')).toHaveText(READ_REACTION, { timeout: WAIT });
  });

  test("restores the delivered scene in a fresh context and drops a mismatched scene ID", async ({ page, browser }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    const pendingSaves = trackPendingSaves(page);
    const url = await reachLetterChoice(page, "read-name");
    await tapVisible(page, page.getByRole("button", { name: "Carry the letter into Act III" }));
    await tapVisible(page, page.getByRole("button", { name: "Hand the clerk the letter you read" }));
    await expect(page.locator('[data-act-three-reaction="read-name"]')).toHaveText(READ_REACTION, { timeout: WAIT });
    await closeAfterSavesSettle(page, pendingSaves);

    // Matching scene ID: the delivered scene and its reaction come back.
    const restored = await freshPhonePage(browser);
    await restored.page.goto(url, { waitUntil: "load" });
    await expect(restored.page.locator(`[data-act-three-scene-id="${READ_SCENE}"]`)).toBeVisible({ timeout: WAIT });
    await expect(restored.page.locator('[data-act-three-reaction="read-name"]')).toHaveText(READ_REACTION);
    await restored.context.close();

    // Mismatched scene ID: the server save claims the pocket-unread scene
    // for a read-name step. Restore must drop the ID, keep the read-name
    // scene, and offer its delivery control again instead of a reaction.
    const tampered = await freshPhonePage(browser);
    let rewrites = 0;
    await tampered.page.route(SAVE_ROUTE, async (route) => {
      if (route.request().method() !== "GET") {
        await route.continue();
        return;
      }
      const response = await route.fetch();
      const body = await response.text();
      if (body.includes(READ_SCENE)) rewrites += 1;
      await route.fulfill({ response, body: body.split(READ_SCENE).join(POCKET_SCENE) });
    });
    await tampered.page.goto(url, { waitUntil: "load" });
    const readScene = tampered.page.locator(`[data-act-three-scene-id="${READ_SCENE}"]`);
    await expect(readScene).toBeVisible({ timeout: WAIT });
    expect(rewrites).toBeGreaterThan(0);
    await expect(readScene.getByRole("button", { name: "Hand the clerk the letter you read" })).toBeVisible();
    await expect(tampered.page.locator("[data-act-three-reaction]")).toHaveCount(0);
    await expect(tampered.page.locator(`[data-act-three-scene-id="${POCKET_SCENE}"]`)).toHaveCount(0);
    await expect.poll(() => storyOf(tampered.page))
      .toMatchObject({ episodeTwoActThreeEntered: true, episodeTwoLetterDeliveredSceneId: null });
    await tampered.context.close();
  });

  test("renders only the tabled reaction line for the chosen branch", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    await reachLetterChoice(page, "pocket-unread");
    await tapVisible(page, page.getByRole("button", { name: "Carry the letter into Act III" }));
    await tapVisible(page, page.getByRole("button", { name: "Give the Child the sealed letter" }));
    const reaction = page.locator('[data-act-three-reaction="pocket-unread"]');
    await expect(reaction).toHaveText(POCKET_REACTION, { timeout: WAIT });
    await expect(reaction).not.toContainText("Registry Clerk");
  });

  test("reaches delivery on both branches by taps on visible controls at 390x844", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT * 2);
    expect(page.viewportSize()).toEqual({ width: 390, height: 844 });
    const branches = [
      { step: "read-name", control: "Hand the clerk the letter you read", reaction: READ_REACTION },
      { step: "pocket-unread", control: "Give the Child the sealed letter", reaction: POCKET_REACTION },
    ] as const;
    for (const { step, control, reaction } of branches) {
      await reachLetterChoice(page, step);
      await tapVisible(page, page.getByRole("button", { name: "Carry the letter into Act III" }));
      await tapVisible(page, page.getByRole("button", { name: control }));
      await expect(page.locator(`[data-act-three-reaction="${step}"]`)).toHaveText(reaction, { timeout: WAIT });
    }
  });
});
