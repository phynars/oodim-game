import { expect, test } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { actOneEnd } from "./helpers/routes";
import {
  PHONE,
  TEST_TIMEOUT,
  WAIT,
  closeAfterSavesSettle,
  expectVisibleInViewport,
  tapVisible,
  trackPendingSaves,
} from "./helpers/actTwoContinuation";

const ENDING_LABELS = "First door: Read the name on the letter. Delivery: Hand the clerk the letter you read. Follow or decline: Follow the Child.";

async function completeEpisodeTwoWithVisibleTaps(page: Parameters<typeof playRoute>[0], id: number) {
  await playRoute(page, `/aftersign/?slot=episode-two-labels-${id}&player=e2e-${id}`, actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"), { inViewport: true });
  await tapVisible(page, page.getByRole("button", { name: "Continue to Act II" }));
  const opening = page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]');
  await tapVisible(page, opening.getByRole("button", { name: "I know where to begin by the quiet door." }));
  await tapVisible(page, opening.getByRole("button", { name: "Enter the first door" }));
  const nextBeat = page.locator('[data-episode-two-next-beat="true"]');
  await tapVisible(page, nextBeat.getByRole("button", { name: "Step through the first door" }));
  await tapVisible(page, nextBeat.getByRole("button", { name: "Read the name on the letter" }));
  await tapVisible(page, nextBeat.getByRole("button", { name: "Carry the letter into Act III" }));
  await tapVisible(page, nextBeat.getByRole("button", { name: "Hand the clerk the letter you read" }));
  await tapVisible(page, nextBeat.getByRole("button", { name: "Follow the Child" }));
  return nextBeat.locator('[data-episode-two-end-card="true"]');
}

test.describe("Episode 2 ending-card choice labels (#3734)", () => {
  test.use(PHONE);

  test("renders every tapped Episode 2 choice label on the ending card", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const pendingSaves = trackPendingSaves(page);
    const endCard = await completeEpisodeTwoWithVisibleTaps(page, Date.now());
    await expect(endCard).toHaveText(ENDING_LABELS, { timeout: WAIT });
    await expectVisibleInViewport(page, endCard);
    await closeAfterSavesSettle(page, pendingSaves);
  });

  test("renders the confident Act II label verbatim on the ending card", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const id = Date.now();
    await playRoute(page, `/aftersign/?slot=episode-two-confident-label-${id}&player=e2e-${id}`, actOneEnd("blunt", "archive-decoy", "keep-official-record", "take"), { inViewport: true });
    await tapVisible(page, page.getByRole("button", { name: "Continue to Act II" }));
    const opening = page.locator('[data-act-two-opening-id="episode-two-act-two-take-opening"]');
    await tapVisible(page, opening.getByRole("button", { name: "I know where to begin by the quiet door." }));
    await expect(opening.locator('[data-act-two-end-card="true"]')).toContainText(
      "Your answer: I know where to begin by the quiet door.",
      { timeout: WAIT },
    );
  });

  test("restores the same Episode 2 ending-card labels in a fresh session", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const id = Date.now();
    const pendingSaves = trackPendingSaves(page);
    await completeEpisodeTwoWithVisibleTaps(page, id);
    await closeAfterSavesSettle(page, pendingSaves);
    const restoredContext = await page.context().browser()!.newContext(PHONE);
    const restoredPage = await restoredContext.newPage();
    await restoredPage.goto(`/aftersign/?slot=episode-two-labels-${id}&player=e2e-${id}`, { waitUntil: "load" });
    await expect(restoredPage.locator('[data-episode-two-end-card="true"]')).toHaveText(ENDING_LABELS, { timeout: WAIT });
    await restoredContext.close();
  });
});
