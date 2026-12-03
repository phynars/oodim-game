import { expect, type Page } from "@playwright/test";

// #3265: at io-next-job the Saint Orra vigil tray is collapsed behind one
// "Go to Saint Orra's vigil" control; the meet / light / spare actions are
// hidden until the player taps it. Specs that drive a vigil action tap the
// opener first, the way a player does.
export const VIGIL_CHOICE_IDS = ["meet-orra", "light-vigil", "spare-vigil"] as const;

export const isVigilChoice = (choiceId: string): boolean =>
  (VIGIL_CHOICE_IDS as readonly string[]).includes(choiceId);

/** Taps the vigil opener when it is showing; a no-op when the tray is already open. */
export async function openVigilTray(page: Page, timeout = 60_000): Promise<void> {
  const opener = page.locator("#openVigilChoiceButton");
  const action = page.locator("#lightVigilButton");
  await expect(
    page.locator("#openVigilChoiceButton:visible, #lightVigilButton:visible").first(),
    "the Saint Orra vigil opener or its actions must show",
  ).toBeVisible({ timeout });
  if (await opener.isVisible()) await opener.click();
  await expect(action).toBeVisible({ timeout });
}
