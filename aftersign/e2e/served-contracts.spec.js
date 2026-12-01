import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";

const baseline = JSON.parse(
  await readFile(new URL("./fixtures/contract-baseline.json", import.meta.url), "utf8"),
);

test("served runtime preserves public game and DOM contracts", async ({ page }) => {
  await page.goto(`/aftersign/?slot=served-contracts-${Date.now()}`, {
    waitUntil: "load",
  });

  await page.waitForFunction(
    () => window.__game?.scene?.ready === true,
    undefined,
    { timeout: 10_000 },
  );

  const gameContract = await page.evaluate((methods) => {
    const game = window.__game;
    return Object.fromEntries(
      methods.map((method) => [method, typeof game[method]]),
    );
  }, baseline.gameMethods);
  for (const method of baseline.gameMethods) {
    expect(gameContract[method]).toBe("function");
  }

  for (const selector of baseline.domSelectors) {
    await expect(page.locator(selector)).toHaveCount(1);
  }
});
