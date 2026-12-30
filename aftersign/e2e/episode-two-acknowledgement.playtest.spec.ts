import { expect, test } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { actOneEnd } from "./helpers/routes";
import { expectVisibleInViewport, PHONE, tapVisible, TEST_TIMEOUT, WAIT } from "./helpers/actTwoContinuation";

test.describe("Episode 2 acknowledgement and delivery outcome (#3769)", () => {
  test.use(PHONE);

  async function openActTwo(page: Parameters<typeof playRoute>[0], answer: "take" | "refuse") {
    const id = Date.now();
    await playRoute(
      page,
      `/aftersign/?slot=episode-two-ack-${answer}-${id}&player=e2e-${id}`,
      actOneEnd("blunt", "archive-decoy", "keep-official-record", answer),
      { inViewport: true },
    );
    const continueButton = page.getByRole("button", { name: "Continue to Act II" });
    await expectVisibleInViewport(page, continueButton);
    await tapVisible(page, continueButton);
    const opening = page.locator(`[data-act-two-opening-id="episode-two-act-two-${answer}-opening"]`);
    await expect(opening).toBeVisible({ timeout: WAIT });
    return opening;
  }

  test("acknowledges each Child answer within 300 ms after a visible tap", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    for (const answer of ["take", "refuse"] as const) {
      const opening = await openActTwo(page, answer);
      const selected = answer === "take"
        ? opening.getByRole("button", { name: /I know where to begin/ })
        : opening.getByRole("button", { name: "I don't know." });
      await expectVisibleInViewport(page, selected);
      await tapVisible(page, selected);
      const acknowledgement = opening.locator('[data-unaddressed-child-response="true"]');
      await expect(acknowledgement).toBeVisible({ timeout: 300 });
      await expect(acknowledgement).toContainText(answer === "take" ? "I know where to begin." : "I don't know.");
    }
  });

  test("names the confirmed delivery in the Episode 2 outcome", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const opening = await openActTwo(page, "take");
    await tapVisible(page, opening.getByRole("button", { name: /I know where to begin/ }));
    await expect(opening.locator('[data-act-two-end-card="true"]')).toContainText("The Ledger Run", { timeout: WAIT });
  });

  test("keeps the Act II outcome in progress with a visible continuation", async ({ page }) => {
    test.setTimeout(TEST_TIMEOUT);
    const opening = await openActTwo(page, "take");
    await tapVisible(page, opening.getByRole("button", { name: /I know where to begin/ }));
    await expect(opening.locator('[data-act-two-continuation="to-be-continued"]')).toContainText("The next story beat is waiting beyond the first door.", { timeout: WAIT });
    await expect(opening).not.toContainText(/end of Episode 2 for now/i);
    await expect(opening).not.toContainText(/No further story/i);
    await expectVisibleInViewport(page, opening.getByRole("button", { name: "Enter the first door" }));
  });
});
