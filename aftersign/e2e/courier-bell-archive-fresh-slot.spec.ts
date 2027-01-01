import { expect, test } from "@playwright/test";
import { playSteps } from "./helpers/route";
import { redTagReturn, type ReturnReason } from "./helpers/routes";

// #3796 guard: on a FRESH slot (no checkpoint, no seeded state) a phone
// player who plays first delivery → second packet → red-tag delivery →
// return to Io by taps, then taps "Carry the name" and "the courier"
// (the remembered-name label `cleanName()` falls back to when no name is
// stored), must be offered "Go to the Unlit Door" on screen.
//
// The seeded bell-archive-phone-reach spec starts from a recorded
// checkpoint and taps by data attribute; this one plays every step and
// taps by accessible name, the way the reporter did.

const PHONE_VIEWPORT = { width: 390, height: 844 } as const;
const WAIT_MS = 15_000;
const REASONS: ReturnReason[] = ["blunt", "kind", "evasive"];

test.describe("Bell Archive courier choice continues from a fresh slot (#3796)", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  for (const reason of REASONS) {
    test(`${reason} return: tapping the courier reveals Go to the Unlit Door`, async ({ page }) => {
      test.setTimeout(240_000);
      const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      const url = `/aftersign/?slot=courier-3796-${reason}-${id}&player=e2e-${id}`;
      await playSteps(page, url, redTagReturn(reason).steps);

      const carry = page.getByRole("button", { name: /carry the name/i });
      await expect(carry).toBeVisible({ timeout: WAIT_MS });
      await carry.tap();

      const courier = page.getByRole("button", { name: "the courier" });
      await expect(courier).toBeVisible({ timeout: WAIT_MS });
      await courier.tap();

      const door = page.getByRole("button", { name: "Go to the Unlit Door" });
      await expect(door).toBeInViewport({ timeout: 25_000 });
      await expect(door).toBeEnabled();
    });
  }
});
