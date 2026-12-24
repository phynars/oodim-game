import { expect, type Page } from "@playwright/test";
import { returnToIoAfterDelivery } from "./returnToIo";
import { doorJourney, type DoorChoice, type DoorJourneyStep } from "./routes";

const WAIT = 15_000;

export type DoorRoute = "direct" | "safe" | "risky";
type Advance = (page: Page, selector: string, expected: string) => Promise<void>;
type DeliveryReturn = (page: Page) => Promise<void>;

export interface DoorJourneyOptions {
  route?: DoorRoute;
  reason?: "kind" | "evasive" | "blunt";
  maud?: "remembered-name" | "archive-decoy";
  advance?: Advance;
  deliverAndReturnToIo?: DeliveryReturn;
  assertShortcutEnabled?: boolean;
  through?: "door-choices" | "episode-two-begun";
}

export async function tap(page: Page, selector: string): Promise<void> {
  const control = page.locator(selector);
  await expect(control).toBeVisible({ timeout: WAIT });
  await control.tap();
}

async function tapAdvance(page: Page, selector: string, expected: string): Promise<void> {
  await tap(page, selector);
  await expect(page.locator(expected), `tap ${selector} reaches ${expected}`).toBeVisible({ timeout: WAIT });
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
  // #3302: every `expected` below names state that only exists after its tap
  // (a new beat id, a take-ack line, a selected-route stamp, aria-pressed), so
  // a tap that does nothing cannot satisfy it.
  await advance(page, `#offeredJobs button[data-offered-job-id="${jobId}"]`, `#jobTakeAckLine[data-aftersign-job-take-ack="${jobId}"]`);
  await advance(page, "#packetButton", '[data-beat-id="packet-choice"]');
  await beat(page, "packet-choice");
  if (route !== "direct") {
    await advance(page, 'button[data-aftersign-tap-choice="take-the-long-way"]', '#routeRiskChoice[data-aftersign-selected-action="take-the-long-way"]');
    if (route === "risky") {
      const shortcut = page.locator('button[data-aftersign-tap-choice="take-the-shortcut"]');
      if (assertShortcutEnabled) await expect(shortcut).toBeEnabled({ timeout: WAIT });
      await advance(page, 'button[data-aftersign-tap-choice="take-the-shortcut"]', '#routeRiskChoice[data-aftersign-selected-action="take-the-shortcut"]');
    }
  }
  await advance(page, 'button[data-choice-id="acknowledge-kiosk"]', 'button[data-choice-id="acknowledge-kiosk"][aria-pressed="true"]');
  if (deliver) await deliver(page);
  else {
    await advance(page, 'button[data-choice-id="deliver-packet"]', '[data-beat-id="packet-delivered"]');
    await returnToIoAfterDelivery(page);
  }
  await beat(page, "io-return-recognition");
}

async function playDoorJourneyStep(page: Page, step: DoorJourneyStep, door: DoorChoice, advance: Advance, deliver: DeliveryReturn | undefined, assertShortcutEnabled: boolean): Promise<void> {
  switch (step.action) {
    case "deliver":
      await deliverOffered(page, step.jobId, step.journey, advance, deliver, assertShortcutEnabled && step.jobId === "job-safe-delivery");
      return;
    case "return-reason":
      await advance(page, `button[data-return-reason="${step.reason}"]:not([disabled])`, '[data-beat-id="return-tone-choice"]');
      await beat(page, "return-tone-choice");
      return;
    case "choice": {
      const selectors = {
        "ask-for-next-job": ['button[data-choice-id="ask-for-next-job"]', '[data-beat-id="io-next-job"]'],
        "accept-second-packet": ['button[data-choice-id="accept-second-packet"]', '#line[data-beat-id="io-next-job"]:has-text("what you are willing to owe")'],
        "deliver-packet": ['button[data-choice-id="deliver-packet"]', '[data-beat-id="packet-offered"]'],
        "open-unlit-door": ['button[data-choice-id="open-unlit-door"]', `button[data-choice-id="${door}"]`],
        "begin-episode-two": ["#beginEpisodeTwo", "#episodeTwoJob"],
      } as const;
      const [selector, expected] = selectors[step.id];
      await advance(page, selector, expected);
      if (step.id === "ask-for-next-job") await beat(page, "io-next-job");
      return;
    }
    case "orra-payback":
      await advance(page, 'button[data-orra-payback-action="carry-name-to-bell-archive"]', '[data-maud-name-choice="archive-decoy"]');
      return;
    case "maud-choice":
      await advance(page, `[data-maud-name-choice="${step.choice}"]`, '[data-choice-id="open-unlit-door"]');
      return;
    case "door-choice":
      await advance(page, `button[data-choice-id="${step.choice}"]`, "#beginEpisodeTwo");
      return;
  }
}

/** Drives rendered Episode 1 controls to a selected Unlit Door outcome. */
export async function playToDoor(page: Page, door: DoorChoice, options: DoorJourneyOptions = {}): Promise<void> {
  const {
    route = "direct",
    reason = "blunt",
    maud = "archive-decoy",
    advance = tapAdvance,
    deliverAndReturnToIo,
    assertShortcutEnabled = false,
    through = "episode-two-begun",
  } = options;
  for (const step of doorJourney({ reason, maud, door, journey: route }, through)) {
    await playDoorJourneyStep(page, step, door, advance, deliverAndReturnToIo, assertShortcutEnabled);
  }
}
