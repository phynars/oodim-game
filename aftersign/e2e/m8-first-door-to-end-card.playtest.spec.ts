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

// #3706 — the M8 playtest gate (#3646 criterion 7). One spec walks the whole
// M8 outcome on a 390x844 phone: boot -> Act I end -> Act II -> first door ->
// letter choice (both branches) -> Act III delivery -> Follow or Decline ->
// Episode 2 end card. Every player action is a tap on a visible control;
// `window.__game` is never touched. In CI (PLAY mode, helpers/route.ts)
// playRoute opens a fresh player/slot and taps every Act I step from boot.
//
// If a beat is unreachable by taps this spec must fail, naming the story that
// owns the beat: #3670 (first door -> Act III delivery) or #3705
// (Follow/Decline -> end card).

const READ_SCENE = "episode-two-act-three-read-name-delivery";
const POCKET_SCENE = "episode-two-act-three-pocket-unread-delivery";
const READ_REACTION = "Registry Clerk: You read the name before you came. It's in your own hand, so I'll take it from you.";
const POCKET_REACTION = "Unaddressed Child: You kept the seal unbroken. Then the name arrives before it's read.";
const FOLLOW_LINE = "Unaddressed Child: Then walk with me. The next door has your name on it too.";
const DECLINE_LINE = "Unaddressed Child: Then I'll go on alone. Remember that you let me.";
const END_CARD_COPY =
  "This is the final screen for Episode 2. No further story yet; your progress is saved, so you can safely leave until the next episode.";

type Branch = "read-name" | "pocket-unread";
type Answer = "follow" | "decline";

const BRANCH = {
  "read-name": {
    letterChoice: "Read the name on the letter",
    scene: READ_SCENE,
    recipient: "The Registry Clerk at the lamp window",
    deliver: "Hand the clerk the letter you read",
    reaction: READ_REACTION,
  },
  "pocket-unread": {
    letterChoice: "Pocket it unread",
    scene: POCKET_SCENE,
    recipient: "The Unaddressed Child",
    deliver: "Give the Child the sealed letter",
    reaction: POCKET_REACTION,
  },
} as const;

const ANSWER = {
  follow: { label: "Follow the Child", line: FOLLOW_LINE, other: DECLINE_LINE },
  decline: { label: "Decline and stay", line: DECLINE_LINE, other: FOLLOW_LINE },
} as const;

const freshPhonePage = async (browser: Browser) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  return { context, page: await context.newPage() };
};

test.describe("M8 first door to Episode 2 end card (#3706)", () => {
  test.use(PHONE);

  /** Boot a fresh player/slot and tap through to the Act III recipient scene. */
  const bootToActThree = async (page: Page, branch: Branch, answer: Answer) => {
    expect(page.viewportSize()).toEqual({ width: 390, height: 844 });
    const id = `${branch}-${answer}-${Date.now()}`;
    const url = `/aftersign/?slot=m8-gate-${id}&player=e2e-${id}`;
    await playRoute(page, url, actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"), { inViewport: true });

    await tap(page, CONTINUE_TO_ACT_TWO);
    const opening = page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]');
    await expect(opening).toBeVisible({ timeout: WAIT });
    await tapVisible(page, opening.getByRole("button", { name: /I know where to begin/ }));
    await tapVisible(page, opening.getByRole("button", { name: "Enter the first door" }));
    await tapVisible(page, page.getByRole("button", { name: "Step through the first door" }));

    // First-door letter choice: the corridor heading is up, Act III is not.
    await tapVisible(page, page.getByRole("button", { name: BRANCH[branch].letterChoice }));
    await expect(page.getByText("Episode 2 — Beyond the first door")).toBeVisible({ timeout: WAIT });
    await expect(page.locator('[data-act-three-title="true"]')).toHaveCount(0);

    // Act III entry: the heading changes and the branch's recipient appears.
    await tapVisible(page, page.getByRole("button", { name: "Carry the letter into Act III" }));
    await expect(page.locator('[data-act-three-title="true"]')).toHaveText(/Act III/, { timeout: WAIT });
    await expect(page.getByText("Episode 2 — Beyond the first door")).toHaveCount(0);
    const scene = page.locator(`[data-act-three-scene-id="${BRANCH[branch].scene}"]`);
    await expect(scene).toContainText(BRANCH[branch].recipient, { timeout: WAIT });
    return url;
  };

  /** From the Act III recipient scene: deliver, answer, and land on the end card. */
  const deliverAnswerAndFinish = async (page: Page, branch: Branch, answer: Answer) => {
    const scene = page.locator(`[data-act-three-scene-id="${BRANCH[branch].scene}"]`);
    await tapVisible(page, scene.getByRole("button", { name: BRANCH[branch].deliver }));
    await expect(page.locator(`[data-act-three-reaction="${branch}"]`)).toHaveText(BRANCH[branch].reaction, { timeout: WAIT });

    // Before the answer: both controls are offered and the end card is not up.
    await expect(page.getByRole("button", { name: "Follow the Child" })).toBeVisible({ timeout: WAIT });
    await expect(page.getByRole("button", { name: "Decline and stay" })).toBeVisible();
    await expect(page.locator('[data-episode-two-completion-title="true"]')).toHaveCount(0);

    await tapVisible(page, page.getByRole("button", { name: ANSWER[answer].label }));
    await expect(page.locator(`[data-act-three-child-response="${answer}"]`)).toHaveText(ANSWER[answer].line, { timeout: WAIT });
    await expect(page.getByText(ANSWER[answer].other)).toHaveCount(0);

    const finale = page.locator('[data-episode-two-completion-title="true"]');
    await expect(finale).toHaveText("Episode 2 finale", { timeout: WAIT });
    await expect(finale).toBeInViewport();
    await expect(page.locator('[data-act-three-continuation="content-complete"]')).toContainText(END_CARD_COPY);
    await expect(page.getByRole("button", { name: "Follow the Child" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Decline and stay" })).toHaveCount(0);
  };

  for (const branch of ["read-name", "pocket-unread"] as const) {
    for (const answer of ["follow", "decline"] as const) {
      test(`boots, takes the ${branch} first door, ${answer}s, and reaches the E2 end card by taps`, async ({ page }) => {
        test.setTimeout(TEST_TIMEOUT * 2);
        await bootToActThree(page, branch, answer);
        await deliverAnswerAndFinish(page, branch, answer);
      });
    }
  }

  for (const { branch, answer } of [
    { branch: "read-name", answer: "decline" },
    { branch: "pocket-unread", answer: "follow" },
  ] as const) {
    test(`resumes mid-Act III (${branch}) after a reload and still reaches the end card (${answer})`, async ({ page, browser }) => {
      test.setTimeout(TEST_TIMEOUT * 2);
      const pendingSaves = trackPendingSaves(page);
      const url = await bootToActThree(page, branch, answer);
      // Leave mid-Act III: entered, letter not yet delivered.
      await closeAfterSavesSettle(page, pendingSaves);

      const resumed = await freshPhonePage(browser);
      await resumed.page.goto(url, { waitUntil: "load" });
      const scene = resumed.page.locator(`[data-act-three-scene-id="${BRANCH[branch].scene}"]`);
      await expect(scene).toContainText(BRANCH[branch].recipient, { timeout: WAIT });
      await expect(scene.getByRole("button", { name: BRANCH[branch].deliver })).toBeVisible();
      await expect(resumed.page.locator("[data-act-three-reaction]")).toHaveCount(0);
      await deliverAnswerAndFinish(resumed.page, branch, answer);
      await resumed.context.close();
    });
  }
});
