import { expect, test, type Page } from "@playwright/test";
import { playSteps } from "./helpers/route";
import { packetChoice } from "./helpers/routes";

const viewports = [
  { width: 390, height: 844 },
  { width: 1456, height: 839 },
];

async function playToPacketChoice(page: Page, tag: string) {
  const slot = `${tag}-${Date.now()}`;
  // The game writes no save before the packet choice, so this route has no
  // checkpoint to seed from (playRoute's recorder waits for a save): it is
  // always tapped, which is three taps.
  await playSteps(page, `/aftersign/?slot=${slot}&player=e2e-${slot.slice(-6)}`, packetChoice().steps);
  await expect(page.locator("[data-aftersign-packet-choice-affordance]")).toBeVisible();
}

test.describe("packet-choice layout and route-memory feedback", () => {
  // playRoute taps each route step, so the context needs touch.
  test.use({ hasTouch: true });

  for (const viewport of viewports) {
    test(`keeps the packet instruction clear of its label at ${viewport.width}×${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await playToPacketChoice(page, `packet-choice-layout-${viewport.width}`);
      const instruction = page.locator("[data-aftersign-packet-choice-affordance]");

      const [instructionBox, packetBox] = await Promise.all([
        instruction.boundingBox(),
        page.locator("#packetButton").boundingBox(),
      ]);
      expect(instructionBox).not.toBeNull();
      expect(packetBox).not.toBeNull();
      expect(
        instructionBox!.x < packetBox!.x + packetBox!.width
          && instructionBox!.x + instructionBox!.width > packetBox!.x
          && instructionBox!.y < packetBox!.y + packetBox!.height
          && instructionBox!.y + instructionBox!.height > packetBox!.y,
      ).toBe(false);
    });
  }

  // #3370: Io's packet-choice line must answer the route fork the player
  // tapped instead of repeating the packet line.
  const forkReplies = [
    { button: "#acknowledgeRouteButton", label: "I listened", reply: /^You listened\./ },
    { button: "#skipRouteButton", label: "I ran early", reply: /^You ran early\./ },
  ];
  for (const fork of forkReplies) {
    test(`Io answers the "${fork.label}" route choice`, async ({ page }) => {
      await playToPacketChoice(page, `route-fork-io-${fork.label.replace(/\s+/g, "-")}`);
      const ioLine = page.locator("#line");
      await expect(ioLine).toHaveText(
        "Good. Some doors only open for people who can carry a secret without looking inside.",
      );
      const button = page.locator(fork.button);
      await expect(button).toHaveText(fork.label);
      await button.click();
      await expect(ioLine).toHaveText(fork.reply);
    });
  }

  test("names the selected route-memory choice after a visible tap", async ({ page }) => {
    await playToPacketChoice(page, "route-memory-feedback");

    const routeChoice = page.locator("#routeRiskChoice");
    const choice = routeChoice.locator("button").first();
    const choiceName = await choice.innerText();
    await choice.click();

    await expect(routeChoice).toContainText(choiceName);
    await expect(routeChoice.locator("[data-aftersign-route-memory-confirmation]")).toHaveText(
      `Selected route: ${choiceName.trim()}. Route recorded for this delivery.`,
    );
  });
});
