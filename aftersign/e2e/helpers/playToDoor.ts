import { expect, type Page } from "@playwright/test";
import { returnToIoAfterDelivery } from "./returnToIo";

const WAIT = 15_000;

export type DoorRoute = "direct" | "safe" | "risky";
type Advance = (page: Page, selector: string, expected: string) => Promise<void>;
type DeliveryReturn = (page: Page) => Promise<void>;

export interface DoorJourneyOptions {
  route?: DoorRoute;
  advance?: Advance;
  deliverAndReturnToIo?: DeliveryReturn;
  assertShortcutEnabled?: boolean;
}

export async function tap(page: Page, selector: string): Promise<void> {
  const control = page.locator(selector);
  await expect(control).toBeVisible({ timeout: WAIT });
  await control.tap();
}

async function beat(page: Page, id: string): Promise<void> {
  await expect(page.locator(`[data-beat-id="${id}"]`)).toBeVisible({ timeout: WAIT });
}

async function deliverOffered(
  page: Page,
  jobId: string,
  route: DoorRoute,
  advance: Advance,
  deliver: DeliveryReturn | undefined,
  assertShortcutEnabled: boolean,
): Promise<void> {
  await beat(page, "packet-offered");
  await advance(page, `#offeredJobs button[data-offered-job-id="${jobId}"]`, "#packetButton");
  await advance(page, "#packetButton", '[data-beat-id="packet-choice"]');
  await beat(page, "packet-choice");
  if (route !== "direct") {
    await advance(page, 'button[data-aftersign-tap-choice="take-the-long-way"]', '[data-aftersign-tap-choice="take-the-shortcut"]');
    if (route === "risky") {
      const shortcut = page.locator('button[data-aftersign-tap-choice="take-the-shortcut"]');
      if (assertShortcutEnabled) await expect(shortcut).toBeEnabled({ timeout: WAIT });
      await advance(page, 'button[data-aftersign-tap-choice="take-the-shortcut"]', '[data-choice-id="acknowledge-kiosk"]');
    }
  }
  await advance(page, 'button[data-choice-id="acknowledge-kiosk"]', '[data-choice-id="deliver-packet"]');
  if (deliver) await deliver(page);
  else {
    await advance(page, 'button[data-choice-id="deliver-packet"]', '[data-beat-id="packet-delivered"]');
    await returnToIoAfterDelivery(page);
  }
  await beat(page, "io-return-recognition");
}

/** Drives rendered Episode 1 controls to a selected Unlit Door outcome. */
export async function playToDoor(page: Page, door: string, options: DoorJourneyOptions = {}): Promise<void> {
  const { route = "direct", advance = tap, deliverAndReturnToIo, assertShortcutEnabled = false } = options;
  await deliverOffered(page, "job-safe-delivery", route, advance, deliverAndReturnToIo, assertShortcutEnabled);
  await advance(page, 'button[data-return-reason="blunt"]:not([disabled])', '[data-beat-id="return-tone-choice"]');
  await beat(page, "return-tone-choice");
  await advance(page, 'button[data-choice-id="ask-for-next-job"]', '[data-beat-id="io-next-job"]');
  await beat(page, "io-next-job");
  await advance(page, 'button[data-choice-id="accept-second-packet"]', '[data-choice-id="deliver-packet"]');
  await advance(page, 'button[data-choice-id="deliver-packet"]', '[data-beat-id="packet-offered"]');
  await deliverOffered(page, "job-night-transfer", "direct", advance, deliverAndReturnToIo, false);
  await advance(page, 'button[data-orra-payback-action="carry-name-to-bell-archive"]', '[data-maud-name-choice="archive-decoy"]');
  await advance(page, 'button[data-maud-name-choice="archive-decoy"]', '[data-choice-id="open-unlit-door"]');
  await advance(page, 'button[data-choice-id="open-unlit-door"]', `button[data-choice-id="${door}"]`);
  await advance(page, `button[data-choice-id="${door}"]`, "#beginEpisodeTwo");
  await advance(page, "#beginEpisodeTwo", "#episodeTwoJob");
}
