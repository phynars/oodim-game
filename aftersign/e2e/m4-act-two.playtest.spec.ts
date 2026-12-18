import { expect, test, type Browser, type Page } from "@playwright/test";
import { enabledControlKeys, expectRevealedControlsInView, playRoute } from "./helpers/route";
import { nextJob } from "./helpers/routes";
import { performPacketGesture } from "./helpers/packetGesture";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";
import { isVigilChoice, openVigilTray } from "./helpers/vigil";

// M4 PLAYTEST gate (#2705): taps-only, phone viewport, served page.
// #3002: also verifies the focused Unlit Door card after its visible tap.
//
// What this adds beyond maud-bell-archive.playtest.spec.ts /
// maud-bell-archive-fresh-context.spec.ts: those assert only data-* ids.
// This spec asserts the VISIBLE text at every dialogue change: the Episode 1
// card, the red-tag control, Orra's recall naming the path's real first tap
// (and not the other path's), the payback control, Maud's archive prompt, and
// the bell ending card. It does this for two records with different first taps
// and different Maud name choices.
//
// Each record validates both visible play paths: the Episode 1 red-tag recall
// and the red-tag payback route into Maud's Bell Archive. The latter ends with
// a persisted bell outcome, checked again after a fresh browser context.

const PHONE_VIEWPORT = { width: 390, height: 844 } as const;
const WAIT_MS = 15_000;

// Verbatim from aftersign/main.js saintOrraRecallLine().
const RECALL_TAKE = "You took the red tag at once. I remember the hand that did not wait.";
const RECALL_ASK = "You asked what changed before you carried it. I remember the question.";
// Verbatim from aftersign/src/bellArchiveScene.ts.
const MAUD_TITLE = "Maud Underbell — Bell Archive";
const MAUD_PROMPT = "Maud opens the archive. Which name did the bell keep?";
// Verbatim from aftersign/main.js renderText() #saintOrraReturnNeed (fresh
// slot: player.name unset → "the courier", the remembered-name choice).
const ORRA_RETURN_NEED =
  'Saint Orra: The red tag was mine. Maud Underbell\'s Bell Archive needs your name, "the courier". Carry it there — "Mara Vell" and "Orra Bell" are names the archive offers to trap you.';
const ARCHIVE_CONTROL = 'button[data-orra-payback-action="carry-name-to-bell-archive"]';

function slotUrl(slot: string, playerId: string): string {
  return `/aftersign/?slot=${slot}&player=${playerId}`;
}

// #3098 / #3128: every tap that reveals controls must bring them into view
// with no swipe. The check lives once, in helpers/route.ts
// (expectRevealedControlsInView, also the `revealedInView` play option).
const seenControls = new WeakMap<Page, Set<string>>();

async function tapRevealed(page: Page, target: ReturnType<Page["locator"]>): Promise<void> {
  const seen = seenControls.get(page);
  if (seen) await expectRevealedControlsInView(page, seen);
  seenControls.set(page, new Set(await enabledControlKeys(page)));
  await target.tap();
}

async function tapVisible(page: Page, selector: string): Promise<void> {
  const target = page.locator(selector).first();
  await expect(target).toBeVisible({ timeout: WAIT_MS });
  await tapRevealed(page, target);
}

async function tapChoice(page: Page, choiceId: string): Promise<void> {
  if (isVigilChoice(choiceId)) await openVigilTray(page, WAIT_MS);
  await tapVisible(page, `button[data-choice-id="${choiceId}"]:not([disabled])`);
}

async function waitForBeat(page: Page, beatId: string): Promise<void> {
  await expect(page.locator(`[data-beat-id="${beatId}"]`)).toBeVisible({
    timeout: WAIT_MS,
  });
}

async function openFreshContext(browser: Browser, slot: string, playerId: string) {
  const context = await browser.newContext({
    viewport: PHONE_VIEWPORT,
    hasTouch: true,
    isMobile: true,
  });
  await context.addInitScript(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  const page = await context.newPage();
  await page.goto(slotUrl(slot, playerId), { waitUntil: "load" });
  return { context, page };
}

// Boot → first delivery → Io's next-job beat, by taps only.
// Opens the URL at Io's next-job offer after a blunt first return (played in
// CI and on the served replay, seeded in the box).
async function reachNextJob(page: Page, url: string): Promise<void> {
  await playRoute(page, url, nextJob("blunt"));
}

const CASES = [
  {
    label: "A",
    firstTap: "accept-second-packet",
    vigil: "light-vigil",
    recall: RECALL_TAKE,
    otherRecall: RECALL_ASK,
    episodeOneEndingId: "ending-bell-true",
    episodeOneBell: "The Bell Archive rings Orra's name true.",
    episodeOneLight: "South district light: lit",
    maudChoice: "remembered-name",
    endingId: "maud-bell-archive-lit",
    endingLine: "The Archive district lamp stays lit.",
    endingDialogue: "The archive rests.",
    doorDialogue: "Maud pays by carrying the darkness elsewhere.",
    endingLight: "Archive district lamp: lit",
  },
  {
    label: "B",
    firstTap: "ask-what-changed",
    // #3100: lighting the vigil accepts the red tag (light stays on), so the
    // light-out record is reached by sparing the vigil instead. #3285:
    // sparing the vigil always resolves to the mercy card, even when the
    // player asked what changed instead of accepting the red tag.
    vigil: "spare-vigil",
    recall: RECALL_ASK,
    otherRecall: RECALL_TAKE,
    episodeOneEndingId: "ending-vigil-spared",
    episodeOneBell: "The Bell Archive keeps the vigil dark, as you asked.",
    episodeOneLight: "South district light: out",
    maudChoice: "archive-decoy",
    endingId: "maud-bell-archive-dark",
    endingLine: "One Archive district lamp goes out.",
    endingDialogue: "The archive closes.",
    doorDialogue: "Orra Bell pays with this district's light.",
    endingLight: "Archive district lamp: out",
  },
] as const;

test.describe("M4 phone Act II playtest (#2705)", () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });

  test("reported red-tag return: leaving the name visibly ends Episode 1", async ({ page }) => {
    test.setTimeout(180_000);
    const playerId = `issue-3442-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await playRoute(page, slotUrl(`issue-3442-${playerId}`, playerId), nextJob("kind"));

    await tapChoice(page, "accept-second-packet");
    await openVigilTray(page, WAIT_MS);
    await tapChoice(page, "meet-orra");
    await tapVisible(page, '#deliverButton:not([disabled])');
    await performPacketGesture(page, "opened", WAIT_MS);
    await tapChoice(page, "acknowledge-kiosk");
    await tapVisible(page, '[data-aftersign-tap-choice="take-the-long-way"]');
    await tapChoice(page, "deliver-packet");
    await tapChoice(page, "return-to-io");

    const leaveName = page.locator('button[data-orra-payback-action="leave-name-with-orra"]');
    await expect(leaveName).toBeVisible({ timeout: WAIT_MS });
    await expect(leaveName).toBeEnabled();
    await expect(leaveName).toHaveText("Leave the name with Saint Orra");
    await tapRevealed(page, leaveName);

    await expect(leaveName).toBeDisabled({ timeout: WAIT_MS });
    await expect(leaveName).toHaveAttribute("data-ending", "");
    await expect(leaveName).toHaveText("Name left with Saint Orra — End of Episode 1");

    const ending = page.locator("#episodeOneEnding");
    await expect(ending).toBeVisible({ timeout: WAIT_MS });
    await expect(ending).toContainText("End of Episode 1");
    await expect(ending).toContainText("The Bell Archive path is closed on this run.");
    await expect(ending).toContainText("Replay Episode 1 to carry the name there.");
    await expect(page.locator("#saintOrraReturnNeed")).toHaveCount(0);
    // #3534: terminal status is part of the rendered card's identity, so the
    // tapped terminal card is one card stamped terminal, not a reused
    // non-terminal vigil card.
    const card = ending.locator(".episode-one-ending");
    await expect(card).toHaveCount(1);
    await expect(card).toHaveAttribute("data-ending-terminal", "true");
    await expect(card.locator(".episode-one-ending__terminal")).toHaveText(
      "The Bell Archive path is closed on this run. Replay Episode 1 to carry the name there.",
    );
  });

  // #2804 directed variant: second delivery WITHOUT "Take the second
  // packet". No red tag taken → no Orra need line and no name-carrying
  // control on Io's return card.
  test("#2804: second delivery without taking the red tag offers no archive control", async ({ page }) => {
    test.setTimeout(180_000);
    const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const slot = `m4-2804-skip-${runId}`;
    const playerId = `e2e-m4-2804-skip-${runId}`;
    await reachNextJob(page, slotUrl(slot, playerId));
    await tapChoice(page, "deliver-packet");
    await waitForBeat(page, "packet-offered");
    await tapVisible(page, '#offeredJobs button[data-offered-job-id="job-night-transfer"]');
    await tapVisible(page, "#packetButton");
    await waitForBeat(page, "packet-choice");
    await tapChoice(page, "acknowledge-kiosk");
    await tapChoice(page, "deliver-packet");
    await returnToIoAfterDelivery(page);
    await waitForBeat(page, "io-return-recognition");

    await expect(page.locator("#saintOrraReturnNeed")).toHaveCount(0);
    await expect(page.locator(ARCHIVE_CONTROL)).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("Carry the name to the Bell Archive");
  });

  for (const scenario of CASES) {
    test(`record ${scenario.label}: ${scenario.firstTap} → Episode 1 card → Orra recall, restored`, async ({ page, browser }) => {
      test.setTimeout(180_000);
      const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const slot = `m4-recall-${scenario.label}-${runId}`;
      const playerId = `e2e-m4-recall-${scenario.label}-${runId}`;
      await reachNextJob(page, slotUrl(slot, playerId));
      // The path's real first tap on Io's red-tag offer.
      await tapChoice(page, scenario.firstTap);
      // The vigil tray renders at io-next-job; either vigil tap commits Episode 1.
      await tapChoice(page, scenario.vigil);

      const card = page.locator("#episodeOneEnding [data-ending-id]").first();
      await expect(card).toBeVisible({ timeout: WAIT_MS });
      await expect(card).toHaveAttribute("data-ending-id", scenario.episodeOneEndingId);
      // The vigil resolves before Bell Archive and the Unlit Door, so it must
      // not be presented as the episode's final completion screen.
      await expect(card).toContainText("Saint Orra's vigil");
      await expect(card).not.toContainText("Episode 1 — complete");
      await expect(card).toContainText(scenario.episodeOneBell);
      await expect(card).toContainText(scenario.episodeOneLight);
      // #2824: the whole terminal card must be readable on the phone screen
      // immediately after the player's visible vigil tap, without a swipe.
      await expect
        .poll(async () => card.evaluate((el) => {
          // The card lives inside the bounded, touch-scrollable HUD panel
          // (#2800), so the window viewport is the wrong frame: a card
          // clipped below the panel's scroll fold is still "inside" the
          // window. Measure against the panel's visible box instead.
          const panel = el.closest(".panel");
          if (!panel) return false;
          const c = el.getBoundingClientRect();
          const p = panel.getBoundingClientRect();
          return c.height > 0
            && c.top >= p.top - 1
            && c.bottom <= p.bottom + 1
            && c.bottom <= window.innerHeight + 1;
        }), {
          message: "episode-one ending card fits in the viewport without a player swipe",
          timeout: WAIT_MS,
        })
        .toBe(true);

      const redTag = page.locator('button[data-choice-id="carry-red-tag-to-saint-orra"]:not([disabled])');
      await expect(redTag).toBeVisible({ timeout: WAIT_MS });
      await expect(redTag).toHaveText("Carry the red tag to Saint Orra");
      await tapRevealed(page, redTag);

      const recall = page.locator("#saintOrraRedTagRecall");
      await expect(recall).toHaveText(scenario.recall, { timeout: WAIT_MS });
      await expect(page.locator("body")).not.toContainText(scenario.otherRecall);
      await expect(redTag).toHaveCount(0);

      {
        const { context, page: returning } = await openFreshContext(browser, slot, playerId);
        try {
          await expect(returning.locator("#episodeOneEnding [data-ending-id]").first())
            .toHaveAttribute("data-ending-id", scenario.episodeOneEndingId, { timeout: WAIT_MS });
          await expect(returning.locator("#saintOrraRedTagRecall")).toHaveText(scenario.recall, {
            timeout: WAIT_MS,
          });
          await expect(returning.locator("body")).not.toContainText(scenario.otherRecall);
        } finally {
          await context.close();
        }
      }

      const orraNameCase = page.locator('#saintOrraNameCase[data-beat-id="orra-first-name"]');
      await expect(orraNameCase).toBeVisible({ timeout: WAIT_MS });
      // #2808 F2 — this fresh slot never sets player.name, so the rendered
      // name clause must be the fallback, never a raw "null"/"undefined".
      await expect(orraNameCase).toHaveText(
        "Saint Orra: Maud Underbell needs your name. Carry it sealed to the Bell Archive.",
      );
      await expect(orraNameCase).not.toContainText(/\b(null|undefined)\b/);
      const maudEntry = page.locator(
        'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])',
      );
      const maudEntryState = page.locator(
        'button[data-orra-payback-action="carry-name-to-bell-archive"]',
      );
      await expect(maudEntry).toBeVisible({ timeout: WAIT_MS });
      await expect(maudEntry).toHaveText("Carry the name to the Bell Archive");
      // The pending state can last a single frame before the scene is replaced,
      // so record it with a MutationObserver instead of polling for it.
      await maudEntryState.evaluate((button) => {
        const w = window as unknown as { __maudPendingSeen?: boolean };
        w.__maudPendingSeen = false;
        const check = () => {
          const b = button as HTMLButtonElement;
          if (
            b.disabled &&
            b.getAttribute("aria-busy") === "true" &&
            b.textContent === "Opening Bell Archive…"
          ) {
            w.__maudPendingSeen = true;
          }
        };
        new MutationObserver(check).observe(button, {
          attributes: true,
          childList: true,
          characterData: true,
          subtree: true,
        });
      });
      await tapRevealed(page, maudEntry);
      await expect
        .poll(() =>
          page.evaluate(
            () => (window as unknown as { __maudPendingSeen?: boolean }).__maudPendingSeen,
          ),
        )
        .toBe(true);

      const maud = page.locator('[data-beat="maud-bell-archive"]');
      await expect(maud).toBeVisible({ timeout: WAIT_MS });
      await expect(maud).toContainText(MAUD_TITLE);
      await expect(maud).toContainText(MAUD_PROMPT);
      const nameButton = page.locator(`button[data-maud-name-choice="${scenario.maudChoice}"]`);
      // Carrying the name reveals this row. It must be tappable without a
      // manual phone swipe, not merely present in the DOM.
      await expect
        .poll(async () => {
          const bounds = await nameButton.boundingBox();
          return !!bounds && bounds.y >= 0 && bounds.y + bounds.height <= PHONE_VIEWPORT.height;
        }, { message: "revealed Bell Archive name choice is fully inside the phone viewport", timeout: WAIT_MS })
        .toBe(true);
      const tappedName = await nameButton.textContent();
      await tapRevealed(page, nameButton);

      const ending = page.locator(`[data-ending-id="${scenario.endingId}"]`);
      await expect(ending).toBeVisible({ timeout: WAIT_MS });
      await expect(ending).toContainText(scenario.endingLine);
      await expect(ending).toContainText(tappedName || "");

      const { context, page: returning } = await openFreshContext(browser, slot, playerId);
      try {
        const restored = returning.locator(`[data-ending-id="${scenario.endingId}"]`);
        await expect(restored).toBeVisible({ timeout: WAIT_MS });
        await expect(restored).toContainText(scenario.endingLine);
        await expect(returning.locator("[data-maud-name-choice]")).toHaveCount(0);
      } finally {
        await context.close();
      }
    });

    test(`record ${scenario.label}: red-tag payback → Maud ${scenario.maudChoice} → ${scenario.endingId}, restored`, async ({ page, browser }) => {
      test.setTimeout(240_000);
      const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const slot = `m4-bell-${scenario.label}-${runId}`;
      const playerId = `e2e-m4-bell-${scenario.label}-${runId}`;
      await reachNextJob(page, slotUrl(slot, playerId));
      await tapChoice(page, "accept-second-packet");
      await tapChoice(page, "deliver-packet");
      await waitForBeat(page, "packet-offered");
      await tapVisible(page, '#offeredJobs button[data-offered-job-id="job-night-transfer"]');
      await tapVisible(page, "#packetButton");
      await waitForBeat(page, "packet-choice");
      await tapChoice(page, "acknowledge-kiosk");
      await tapChoice(page, "deliver-packet");
      await returnToIoAfterDelivery(page);
      await waitForBeat(page, "io-return-recognition");

      // #2804 F2: Orra's need line (name to carry + decoys) is on screen
      // before the archive control, and the control sits after it.
      const orraNeed = page.locator('#saintOrraReturnNeed[data-beat-id="orra-return-need"]');
      await expect(orraNeed).toBeVisible({ timeout: WAIT_MS });
      await expect(orraNeed).toHaveText(ORRA_RETURN_NEED);
      const payback = page.locator(
        'button[data-orra-payback-action="carry-name-to-bell-archive"]:not([disabled])',
      );
      await expect(payback).toBeVisible({ timeout: WAIT_MS });
      expect(
        await orraNeed.evaluate((need) => {
          const button = document.getElementById("orraPaybackAction");
          return !!button && !!(need.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING);
        }),
        "archive control renders after Orra's need line",
      ).toBe(true);
      await expect(payback).toHaveText("Carry the name to the Bell Archive");
      await tapRevealed(page, payback);

      const maud = page.locator('[data-beat="maud-bell-archive"]');
      await expect(maud).toBeVisible({ timeout: WAIT_MS });
      await expect(maud).toContainText(MAUD_TITLE);
      await expect(maud).toContainText(MAUD_PROMPT);

      // #2800 / #3020: the card's top must stay reachable. Since #3020 the
      // page scrolls (no nested-card swipe), so the card's top edge is at
      // or below the document top — reachable by scrolling the page up.
      const panel = page.locator(".hud .panel");
      await expect
        .poll(async () => {
          return panel.evaluate((el) => el.getBoundingClientRect().top + window.scrollY >= 0);
        }, { message: "dialogue card top is reachable by page scroll", timeout: WAIT_MS })
        .toBe(true);
      await expect(panel).toHaveCSS("overflow-y", "visible");

      const nameButtons = page.locator("button[data-maud-name-choice]");
      await expect(nameButtons).toHaveCount(3, { timeout: WAIT_MS });
      for (let index = 0; index < 3; index += 1) {
        const nameChoice = nameButtons.nth(index);
        await expect(nameChoice).toBeVisible();
        await expect(nameChoice).not.toHaveText(/^\s*$/);
        // Poll: the newest-section scroll settles over a few frames.
        await expect
          .poll(async () => {
            const bounds = await nameChoice.boundingBox();
            if (!bounds) return false;
            return bounds.y >= 0 && bounds.y + bounds.height <= PHONE_VIEWPORT.height;
          }, { message: `name choice ${index} fully inside the viewport`, timeout: WAIT_MS })
          .toBe(true);
        // Not clipped by the scroll container or covered: the button owns
        // its own center point, i.e. a tap there lands on it.
        const ownsCenter = await nameChoice.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return !!hit && (hit === el || el.contains(hit));
        });
        expect(ownsCenter, `name choice ${index} owns its center point`).toBe(true);
      }
      const nameButton = page.locator(`button[data-maud-name-choice="${scenario.maudChoice}"]`);
      await expect(nameButton).toBeEnabled({ timeout: WAIT_MS });
      const tappedName = await nameButton.textContent();
      await tapRevealed(page, nameButton);

      const ending = page.locator(`[data-ending-id="${scenario.endingId}"]`);
      await expect(ending).toBeVisible({ timeout: WAIT_MS });
      await expect(ending).toContainText("Act II — Bell Archive");
      await expect(ending).toContainText("The Bell Archive rings.");
      await expect(ending).toContainText(scenario.endingLine);
      await expect(ending).toContainText(scenario.endingDialogue);
      await expect(ending).toContainText(tappedName || "");
      await expect(ending).toContainText(scenario.endingLight);

      const unlitDoor = ending.locator('button[data-choice-id="open-unlit-door"]');
      await expect(unlitDoor).toBeVisible({ timeout: WAIT_MS });
      await expect(unlitDoor).toHaveText("Go to the Unlit Door");
      await tapRevealed(page, unlitDoor);
      await expect(ending).toHaveAttribute("data-unlit-door-open", "true");
      const doorCard = page.locator(`[data-ending-id="${scenario.endingId}"]`);

      await test.step("shows The Unlit Door instead of the Bell Archive after the visible door tap", async () => {
        await expect(doorCard).toContainText("The Unlit Door");
        await expect(doorCard).not.toContainText("Act II — Bell Archive");
      });
      await test.step("renders the Maud cost account and only the three door choices on the opened door card", async () => {
        if (scenario.label === "A") {
          await expect(doorCard.locator(".episode-one-ending__recall")).toContainText(scenario.doorDialogue);
        }
        await expect(doorCard.locator('button[data-choice-id]:not([data-choice-id="open-unlit-door"])')).toHaveCount(3);
        await expect(doorCard).not.toContainText("Carry the name to the Bell Archive");
        await expect(doorCard).not.toContainText("Red tag — Saint Orra");
        await expect(doorCard.locator("[data-maud-name-choice]")).toHaveCount(0);
      });
      await test.step("describes every door choice and names the private lie", async () => {
        const consequences = doorCard.locator(".maud-bell-archive__door-consequence");
        await expect(consequences).toHaveCount(3);
        await expect(consequences.nth(1)).toContainText(`false name Mara Vell in ${tappedName || ""}'s record`);
      });
      await test.step("keeps three 44px door choices and descriptions inside the phone card", async () => {
        const choices = doorCard.locator('button[data-choice-id]:not([data-choice-id="open-unlit-door"])');
        await expect(choices).toHaveCount(3);
        for (let index = 0; index < 3; index += 1) {
          const choice = choices.nth(index);
          const consequence = doorCard.locator(".maud-bell-archive__door-consequence").nth(index);
          await expect(choice).toBeVisible();
          await expect(consequence).toBeVisible();
          await expect
            .poll(async () => choice.evaluate((el) => {
              const card = el.closest("[data-unlit-door-open]");
              const button = el.getBoundingClientRect();
              const cardBounds = card?.getBoundingClientRect();
              const consequenceBounds = el.parentElement?.querySelector(".maud-bell-archive__door-consequence")?.getBoundingClientRect();
              return !!cardBounds && !!consequenceBounds && button.height >= 44 && button.top >= cardBounds.top && consequenceBounds.bottom <= cardBounds.bottom;
            }), { message: `door choice ${index} and consequence stay inside the card`, timeout: WAIT_MS })
            .toBe(true);
        }
      });

      await test.step("keeps the official record through a visible door tap and names this archive outcome in Io's recap", async () => {
        const officialRecord = doorCard.locator('button[data-choice-id="keep-official-record"]');
        await expect(officialRecord).toBeVisible();
        await tapRevealed(page, officialRecord);
        const ioFinal = doorCard.locator("[data-io-final-id]");
        await expect(ioFinal).toContainText(tappedName || "");
        await expect(ioFinal).toContainText(scenario.endingLight.endsWith(": lit") ? "stays lit" : "goes out");
      });

      const { context, page: returning } = await openFreshContext(browser, slot, playerId);
      try {
        const restored = returning.locator(`[data-ending-id="${scenario.endingId}"]`);
        await expect(restored).toBeVisible({ timeout: WAIT_MS });
        // The visible official-record tap commits the ending; reload restores
        // that committed card rather than the pre-choice Unlit Door controls.
        await expect(restored).toHaveAttribute("data-door-choice", "keep-official-record");
        await expect(restored).toContainText("End of Episode 1");
        await expect(restored.locator("[data-io-final-id]")).toContainText(tappedName || "");
        await expect(restored.locator("[data-io-final-id]")).toContainText(scenario.endingLight.endsWith(": lit") ? "stays lit" : "goes out");
        await expect(restored.locator('button[data-choice-id]:not([data-choice-id="open-unlit-door"])')).toHaveCount(0);
        await expect(restored.locator(".maud-bell-archive__door-consequence")).toHaveCount(0);
        await expect(returning.locator("[data-maud-name-choice]")).toHaveCount(0);
      } finally {
        await context.close();
      }
    });
  }
});
