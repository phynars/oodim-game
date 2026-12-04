import { expect, test } from "@playwright/test";
import { playRoute } from "./helpers/route";
import { beginEpisodeTwo, doorChoices, nextJob, packetChoice } from "./helpers/routes";

test.describe("Niko identity and current controls (#3259)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  const urlFor = (name: string) => {
    const token = `${name}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    return `/aftersign/?slot=${token}&player=${token}`;
  };

  test("shows a Niko Thread name card with a one-line intro before Niko's first line", async ({ page }) => {
    await playRoute(page, urlFor("niko-card"), beginEpisodeTwo("blunt", "archive-decoy", "keep-official-record"));
    await page.locator("#beginEpisodeTwo").tap();
    const card = page.locator("[data-niko-name-card]");
    const route = page.locator("#nikoThread [data-niko-route]");
    await expect(card).toBeVisible();
    await expect(card.locator("strong")).toHaveText("Niko Thread");
    await expect(card.locator("p")).toHaveCount(1);
    expect(await route.evaluate((node, cardNode) => Boolean(cardNode?.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING), await card.elementHandle())).toBe(true);
  });

  test("next-job screen shows no Lit stair, return-tone, Saint Orra or vigil buttons", async ({ page }) => {
    await playRoute(page, urlFor("next-job"), nextJob("blunt"));
    for (const prefix of ["Lit stair", "Kind return", "Evasive return", "Blunt return", "Meet Saint Orra", "Light the vigil", "Spare the vigil"]) {
      await expect(page.getByRole("button", { name: new RegExp(`^${prefix}`) })).toHaveCount(0);
    }
    await expect(page.getByRole("button", { name: "Go to Saint Orra's vigil" })).toBeVisible();
  });

  test("vigil ending stays reachable through one opener from the next-job screen", async ({ page }) => {
    await playRoute(page, urlFor("vigil-opener"), nextJob("kind"));
    await page.getByRole("button", { name: "Go to Saint Orra's vigil" }).tap();
    await expect(page.locator("#lightVigilButton")).toBeVisible();
    await page.locator("#lightVigilButton").tap();
    await expect(page.locator("#episodeOneEnding [data-ending-id]")).toBeVisible();
  });

  test("red tag says the tapped button was the seal choice", async ({ page }) => {
    await playRoute(page, urlFor("seal-receipt"), nextJob("blunt"));
    await page.getByRole("button", { name: "Take the second packet" }).tap();
    await page.locator("#packetButton").tap();
    await expect(page.locator("#packetButton")).toContainText("You chose to keep the seal");
  });

  test("first screen shows one line explaining what the seal means", async ({ page }) => {
    await page.goto(urlFor("seal-explanation"), { waitUntil: "load" });
    await page.locator('#job-offer-job-safe-delivery').tap();
    await page.locator("#packetButton").tap();
    const explanation = page.locator("[data-seal-explanation]");
    await expect(explanation).toHaveCount(1);
    await expect(explanation).toContainText("whole seal tells Io you did not look inside");
    await expect(explanation).toContainText("broken seal tells Io you did");
  });

  test("Unlit Door option explanations match the dialogue body text size", async ({ page }) => {
    await playRoute(page, urlFor("door-size"), doorChoices("kind", "remembered-name"));
    const dialogue = page.locator(".episode-one-ending__recall");
    const consequences = page.locator(".maud-bell-archive__door-consequence");
    await expect(consequences).toHaveCount(3);
    const size = await dialogue.evaluate((node) => getComputedStyle(node).fontSize);
    for (const consequence of await consequences.all()) {
      await expect(consequence).toHaveCSS("font-size", size);
    }
  });
});
