import { expect, test } from "@playwright/test";

test.describe("AFTERSIGN release notes (#3399)", () => {
  test("opens and dismisses the player-visible signed update without altering the current beat", async ({ page }) => {
    await page.goto("/aftersign/?slot=release-notes-played", { waitUntil: "load" });

    const readout = page.locator("#stateReadout");
    const trigger = page.getByRole("button", { name: "Release notes", exact: true });
    const initialBeat = await readout.textContent();
    await expect(trigger).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");

    await trigger.click();

    const dialog = page.getByRole("dialog", { name: "Release notes" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveText(/November 24, 2026/);
    await expect(dialog).toHaveText(/Blind AI-stranger playtest #10 — M6 closed\./);
    await expect(dialog).toHaveText(/Signed by: Mara Okonkwo/);
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("button", { name: "Close release notes" })).toBeFocused();

    await page.keyboard.press("Escape");

    await expect(dialog).toBeHidden();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
    await expect(readout).toHaveText(initialBeat ?? "");

    await trigger.click();
    await page.getByRole("button", { name: "Close release notes" }).click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(readout).toHaveText(initialBeat ?? "");
  });
});
