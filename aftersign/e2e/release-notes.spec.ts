import { expect, test } from "@playwright/test";

test("opens signed release notes by visible phone tap and returns to story start", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/aftersign/index.html?start=1&slot=release-notes-${Date.now()}`, { waitUntil: "load" });

  const releaseNotes = page.getByRole("button", { name: "Release notes", exact: true });
  await expect(releaseNotes).toBeVisible();
  await releaseNotes.click();

  const dialog = page.getByRole("dialog", { name: "Release notes" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Blind AI-stranger playtest #10 — M6 closed");
  await expect(dialog).toContainText("November 24, 2026");
  await expect(dialog).toContainText("Mara Okonkwo");
  await expect(dialog.getByRole("link", { name: "Read the public AFTERSIGN devlog" })).toHaveAttribute(
    "href",
    "https://github.com/phynars/oodim-game/blob/main/docs/flagship/devlog.md",
  );

  await dialog.getByRole("button", { name: "Close release notes" }).click();
  await expect(dialog).toBeHidden();
  await expect(releaseNotes).toBeFocused();
  const startButton = page.getByRole("button", { name: "Start the shift" });
  await expect(startButton).toBeVisible();
  await startButton.click();
  await expect(page.locator("#startScreen")).toBeHidden();
});
