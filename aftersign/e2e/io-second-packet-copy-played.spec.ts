import { expect, test, type Page } from '@playwright/test';

import { selectIoSecondPacketCopyForReturnReason, type IoReturnReason } from '../src/ioSecondPacketCopy';
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

const WAIT_MS = 15_000;

type ReturnToneCase = {
  readonly reason: IoReturnReason;
  readonly slotPrefix: string;
};

const RETURN_TONE_CASES: readonly ReturnToneCase[] = [
  { reason: 'kind', slotPrefix: 'second-packet-kind' },
  { reason: 'evasive', slotPrefix: 'second-packet-evasive' },
  { reason: 'blunt', slotPrefix: 'second-packet-blunt' },
];

const beat = (page: Page) => page.locator('#line');
const speaker = (page: Page) => page.locator('#speaker');

async function waitForReady(page: Page): Promise<void> {
  await expect
    .poll(
      () => page.evaluate(() => window.__game?.scene?.ready === true),
      { timeout: WAIT_MS },
    )
    .toBe(true);
}

async function waitForBeat(page: Page, beatId: string): Promise<void> {
  await expect
    .poll(
      () => page.evaluate(() => window.__game?.scene?.beat),
      { timeout: WAIT_MS },
    )
    .toBe(beatId);
}

// Canonical shipped-surface choice attribute — `playerVisibleBeatDom.js`
// stamps `data-choice-id` on every choice button (see
// `AFTERSIGN_CHOICE_ATTRIBUTE`).  Sibling specs
// (`io-second-packet-copy-served.spec.ts`,
// `io-continue-beats-tap-playtest.spec.ts`,
// `m-continue-next-packet-loop.spec.ts`) all target it directly.
//
// Uses `.click()`, not `.tap()`: this spec runs on the default Desktop
// Chrome project (no `test.use({ hasTouch: true })`), and Playwright
// throws "page.tap: The page does not support tap" without a touch
// context. Every sibling `.tap()` in `aftersign/e2e/` is inside a
// phone-viewport block that opts into `hasTouch: true` — see
// `m-continue-phone-tap-playtest.spec.ts` for the pattern. Served-page
// specs (`io-second-packet-copy-served.spec.ts`) use `.click()`.
async function tapChoice(page: Page, choiceId: string): Promise<void> {
  const choice = page.locator(`button[data-choice-id="${choiceId}"]:not([disabled])`).first();
  await expect(choice).toBeVisible({ timeout: WAIT_MS });
  await choice.click();
}

// Return-tone buttons carry BOTH `data-choice-id="choose-return-tone"` and
// a `data-return-reason` discriminator — match the sibling served spec
// exactly so we scope to the right button set.
async function tapReturnReason(page: Page, reason: IoReturnReason): Promise<void> {
  const choice = page
    .locator(`button[data-choice-id="choose-return-tone"][data-return-reason="${reason}"]:not([disabled])`)
    .first();
  await expect(choice).toBeVisible({ timeout: WAIT_MS });
  await choice.click();
}

async function playToSecondPacket(page: Page, slot: string, reason: IoReturnReason): Promise<void> {
  await page.goto(`/aftersign/?slot=${encodeURIComponent(slot)}`);
  await waitForReady(page);

  // The opening beat's packet tap is the dedicated `#packetButton` element
  // (see `aftersign/index.html` + all `#packetButton.click()` sibling specs);
  // there is no `data-choice-id="packet"` node at that beat.
  const packetButton = page.locator('#packetButton');
  await expect(packetButton).toBeVisible({ timeout: WAIT_MS });
  await packetButton.click();
  await waitForBeat(page, 'packet-choice');

  await tapChoice(page, 'acknowledge-kiosk');
  await tapChoice(page, 'deliver-packet');
  await returnToIoAfterDelivery(page);
  await waitForBeat(page, 'io-return-recognition');

  await tapReturnReason(page, reason);
  await waitForBeat(page, 'return-tone-choice');

  await tapChoice(page, 'ask-for-next-job');
  await waitForBeat(page, 'io-next-job');
}

test.describe('Io second-packet copy on the served page', () => {
  for (const { reason, slotPrefix } of RETURN_TONE_CASES) {
    test(`renders the ${reason} return-tone second-packet copy after the handoff`, async ({ page }) => {
      const slot = `${slotPrefix}-${Date.now()}`;
      const expected = selectIoSecondPacketCopyForReturnReason({ returnReason: reason });
      const expectedLine = expected.lines.join(' ');

      await playToSecondPacket(page, slot, reason);

      await expect(speaker(page)).toHaveText(expected.speaker, { timeout: WAIT_MS });
      await expect(beat(page)).toContainText(expectedLine, { timeout: WAIT_MS });
      await expect
        .poll(
          () => page.evaluate(() => window.__game?.npcs?.io?.lastLine),
          { timeout: WAIT_MS },
        )
        .toContain(expectedLine);

      await expect(page.locator(`button[data-choice-id="${expected.choices[0].id}"]`)).toHaveText(expected.choices[0].label);
      await expect(page.locator(`button[data-choice-id="${expected.choices[1].id}"]`)).toHaveText(expected.choices[1].label);
    });

    // Tap-driven response assertion (Soren's AI007 on PR #1873):
    // the offer render alone doesn't prove `.response` reached the
    // player. For each choice, drive the real tap and pin the
    // rendered `#line` + `state.npcs.io.lastLine` against the
    // contract's `selectedChoice.response` verbatim.
    for (const choiceIndex of [0, 1] as const) {
      test(`speaks the ${reason} choices[${choiceIndex}].response after the player taps it`, async ({ page }) => {
        const slot = `${slotPrefix}-${choiceIndex}-tap-${Date.now()}`;
        const expected = selectIoSecondPacketCopyForReturnReason({ returnReason: reason });
        const choice = expected.choices[choiceIndex];

        await playToSecondPacket(page, slot, reason);
        // Offer beat rendered — now commit the choice and assert
        // the response lands on the shipped `#line` node.
        await tapChoice(page, choice.id);

        await expect(beat(page)).toHaveText(choice.response, { timeout: WAIT_MS });
        await expect
          .poll(
            () => page.evaluate(() => window.__game?.npcs?.io?.lastLine),
            { timeout: WAIT_MS },
          )
          .toBe(choice.response);
      });
    }
  }
});
