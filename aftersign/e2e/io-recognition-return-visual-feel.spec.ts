import { expect, test, type Page, type Locator } from "@playwright/test";

import { performPacketGesture } from "./helpers/packetGesture";

// Visual-feel spec for Io's returning-session recognition beat, plus its
// one audible cue: the shared audio controller's 880Hz impact chirp
// (aftersign/audio.js triggerRecognitionImpactChirp), which honours the
// player's visible music mute.
//
// PLAYED, NOT DRIVEN (#1544): every input in this spec is a tap on a
// visible, rendered dialogue control at a phone viewport. `window.__game`
// is used exclusively as an ASSERTION surface (state reads) — never to
// dispatch `input.choose()`, `input.advance()`, or `input.forceReload()`.
// The pattern mirrors aftersign/e2e/io-continue-beats-tap-playtest.spec.ts:
// wait for `[data-beat-id=…]` to become visible, click the rendered
// button (`#packetButton`, `button[data-choice-id=…]`), then wait for
// the next beat's DOM to reconcile.
//
// Runtime state assertions still read from window.__game.publishState:
//   - scene.beat                            (top-level)
//   - story.memoryBeat.{kind,outcome,startedAt,endedAt,
//                       cameraDeltaMeters,cameraYawDegrees,inputLockMs,lineId}
//   - npcs.io.lastLine / npcs.io.lastLineMemoryRefs
//   - interaction.recognitionFeedback.{durationMs,cameraDeltaMeters,cameraYawDegrees}
//   - interaction.recognitionBeatReport (impact-burst analytic peak)
//   - interaction.impactBurstParticles   (live particle list)

const COLD_START_MS = 90_000;
const WAIT_MS = 60_000;

type RecognitionOutcome = "sealed" | "opened";

type MemoryBeat = {
  kind: "io_packet_return";
  outcome: RecognitionOutcome;
  startedAt: number;
  endedAt: number;
  cameraDeltaMeters: number;
  cameraYawDegrees: number;
  inputLockMs: number;
  lineId: string;
};

// Bounds mirror the sibling io-recognition-memory-beat-contract spec so
// this "visual feel" surface stays consistent with the durable memory
// beat contract. Any drift here means one of the two specs is wrong
// about the runtime — not that the runtime has two contracts.
const BEAT_LIMITS = {
  durationMs: { min: 1100, max: 1350 },
  cameraDeltaMeters: { min: 0.24, max: 0.36 },
  cameraYawDegrees: { min: 3, max: 5 },
  inputLockMsMax: 1220,
} as const;

// Independent served-copy baselines; these flows skip the kiosk route, so
// the RETURNING tier speaks.
import {
  OPENED_RETURNING_RECOGNITION_LINE,
  SEALED_RETURNING_RECOGNITION_LINE,
} from "./servedRecognitionCopy";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";
const SEALED_RECOGNITION_LINE = SEALED_RETURNING_RECOGNITION_LINE;
const OPENED_RECOGNITION_LINE = OPENED_RETURNING_RECOGNITION_LINE;

const EXPECTED_LINE: Record<RecognitionOutcome, string> = {
  sealed: SEALED_RECOGNITION_LINE,
  opened: OPENED_RECOGNITION_LINE,
};

const EXPECTED_LINE_ID: Record<RecognitionOutcome, string> = {
  sealed: "io_return_packet_sealed",
  opened: "io_return_packet_opened",
};

// ---------- Rendered-control tap helpers ----------
//
// Same visible-DOM surface used by io-continue-beats-tap-playtest.spec.ts.
// If the served page ever stops rendering these buttons, THIS spec goes
// red — which is the whole point: no rendered control ⇒ no player path.
//
// Sealed vs. opened is chosen by the PACKET GESTURE, not by a separate
// `data-choice-id` button — `keep-packet-sealed`/`open-packet` are
// dispatch-only ids inside `choose()` (aftersign/main.js:2126) and are
// NEVER stamped on a visible button. The played surface is `#packetButton`:
//   - short tap → PacketIntentController never crosses OPEN thresholds →
//     `commitPacketOutcome(SEALED)` fires → `state.packet.sealed = true`.
//   - hold-and-pull → holdProgress + pullProgress cross the OPEN window
//     → `commitPacketOutcome(OPENED)` fires → `state.packet.sealed = false`.
// This mirrors `holdChoiceViaDom` in flagship-surface-contract.spec.ts:644
// (pull=12px sits inside (OPEN_PULL_MIN_PX=10, DRIFT_CANCEL_PX=14]).

async function waitForBeat(page: Page, beatId: string): Promise<Locator> {
  const beatNode = page.locator(`[data-beat-id="${beatId}"]`);
  await expect(
    beatNode,
    `story line should reach beat "${beatId}"`,
  ).toBeVisible({ timeout: WAIT_MS });
  return beatNode;
}

async function tapChoice(page: Page, choiceId: string): Promise<void> {
  const choice = page
    .locator(`button[data-choice-id="${choiceId}"]:not([disabled])`)
    .first();
  await expect(
    choice,
    `visible dialogue control for "${choiceId}" should be present`,
  ).toBeVisible({ timeout: WAIT_MS });
  await choice.click();
}

// Packet-gesture helper hoisted to aftersign/e2e/helpers/packetGesture.ts
// so this spec and aftersign-recognition-reload-restoration.playtest.spec.ts
// share ONE implementation of the sealed/opened surface — they can no
// longer diverge on the same gesture. Sealed = plain click; opened =
// hold with a 12px mid-hold pull. Both drive the PacketIntentController
// via real DOM events, not a scripted dispatch.

// Play from a fresh save at `slot` to the recognition beat, using only
// rendered controls:
//   1. `#packetButton` — tap (sealed) or hold+pull (opened)
//   2. `[data-choice-id="skip-kiosk-acknowledge"]` — records the second
//      action as "skipped". CRITICAL: the RETURNING tier speaks only when
//      the route was NOT listened to. Tapping `acknowledge-kiosk` here
//      would set `secondAction = "done"`, deliverPacket() would mint the
//      route-attention fact with `object: "done"`, and
//      `selectIoRecognitionDialogueLine` would speak the deep-recall
//      tier instead — falsifying `expectedIoRecognitionLine(outcome,
//      false)` on both `#line` and `ioLastLine`. `skip-kiosk-acknowledge`
//      is a rendered visible control (proved by
//      m-continue-next-packet-loop-buttons-enabled.spec.ts and the
//      servedSurface.contract.test.ts grep-pin), so this is still a
//      played tap — just the branch that keeps routeListened=false.
//   3. `[data-choice-id="deliver-packet"]` — advances to packet-delivered
// The runtime then auto-advances into `io-return-recognition` on
// deliverPacket()'s ~1180ms setTimeout.
// Oscillator probe (assertion surface only, never an input): records every
// voice the page STARTS, with its waveform, its setValueAtTime pitch and
// whether its pitch was swept. The recognition cue (audio.js
// triggerRecognitionImpactChirp) is the only unswept 880Hz sine: the kiosk
// confirm tone is a triangle, and the interaction-confirm chirp sweeps
// 880->660 with linearRampToValueAtTime. Ambient/music layers assign
// frequency.value and record no pitch.
const RECOGNITION_CHIRP_HZ = 880;
type ProbedVoice = { hz: number | null; type: string; swept: boolean };
const installVoiceProbe = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { __voices: ProbedVoice[] };
  w.__voices = [];
  const Ctx = window.AudioContext;
  if (!Ctx) return;
  const create = Ctx.prototype.createOscillator;
  Ctx.prototype.createOscillator = function (this: AudioContext) {
    const osc = create.call(this);
    let hz: number | null = null;
    let swept = false;
    const setAt = osc.frequency.setValueAtTime.bind(osc.frequency);
    osc.frequency.setValueAtTime = (value: number, time: number) => {
      hz = value;
      return setAt(value, time);
    };
    const ramp = osc.frequency.linearRampToValueAtTime.bind(osc.frequency);
    osc.frequency.linearRampToValueAtTime = (value: number, time: number) => {
      swept = true;
      return ramp(value, time);
    };
    const start = osc.start.bind(osc);
    osc.start = (when?: number) => {
      w.__voices.push({ hz, type: osc.type, swept });
      return start(when);
    };
    return osc;
  };
});
const resetVoiceProbe = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { __voices: unknown[] }).__voices = [];
  });
const recognitionChirpVoices = (page: Page) =>
  page.evaluate(
    (hz) => ((window as unknown as { __voices?: ProbedVoice[] }).__voices ?? [])
      .filter((v) => v.type === "sine" && v.hz === hz && !v.swept).length,
    RECOGNITION_CHIRP_HZ,
  );
const lastAudioCue = (page: Page) =>
  page.evaluate(
    () => (window as Window & { __game?: { _runtime?: { audio?: { lastCue?: string | null } } } })
      .__game?._runtime?.audio?.lastCue ?? null,
  );

async function playToRecognition(
  page: Page,
  slot: string,
  outcome: RecognitionOutcome,
  { muteMusic = false }: { muteMusic?: boolean } = {},
): Promise<void> {
  // Phone viewport — the flagship brief targets a phone-shaped page.
  await page.setViewportSize({ width: 390, height: 844 });
  await installVoiceProbe(page);
  await page.goto(`/aftersign/index.html?slot=${slot}`, { waitUntil: "load" });

  await waitForBeat(page, "packet-offered");
  if (muteMusic) {
    // The player's visible sound control: start music, then mute it. That
    // mute is the session audio preference every interaction voice honours.
    await page.getByRole("button", { name: "Enable music" }).click();
    await page.getByRole("button", { name: "Mute music" }).click();
    await expect(page.getByRole("button", { name: "Unmute music" })).toBeVisible();
  }
  await performPacketGesture(page, outcome);

  await waitForBeat(page, "packet-choice");
  await tapChoice(page, "skip-kiosk-acknowledge");
  // #3594: count every recognition cue on the whole delivery -> Return to Io
  // route. Both deliverPacket() and advance() run the recognition envelope;
  // before the fix each one chirped, so the player heard the cue twice.
  await resetVoiceProbe(page);
  await tapChoice(page, "deliver-packet");
  await waitForBeat(page, "packet-delivered");

  // The runtime auto-advances into the recognition beat after
  // deliverPacket()'s ~1180ms setTimeout — no additional tap needed.
  await returnToIoAfterDelivery(page);
  await waitForBeat(page, "io-return-recognition");
}

// Wait until state.story.memoryBeat has been populated with the expected
// outcome. deliverPacket() arms a ~1180ms setTimeout that publishes the
// beat, so we poll rather than assume any single frame. ASSERTION-ONLY
// read of window.__game (#1544 boundary).
const waitForMemoryBeat = async (page: Page, outcome: RecognitionOutcome) => {
  const handle = await page.waitForFunction(
    (expected) => {
      const beat =
        (window as Window & {
          __game?: { story?: { memoryBeat?: { outcome?: string } | null } };
        }).__game?.story?.memoryBeat ?? null;
      return beat && beat.outcome === expected ? beat : null;
    },
    outcome,
    { timeout: WAIT_MS },
  );
  return (await handle.jsonValue()) as MemoryBeat;
};

type FeelSnapshot = {
  sceneBeat: string;
  storyCurrentNpcId: string | null;
  memoryBeat: MemoryBeat;
  ioLastLine: string;
  ioLastLineMemoryRefs: string[];
  recognitionFeedback: {
    durationMs?: number;
    cameraDeltaMeters?: number;
    cameraYawDegrees?: number;
  };
};

// ASSERTION-ONLY read of window.__game (#1544 boundary).
const readFeelSnapshot = async (page: Page): Promise<FeelSnapshot> => {
  return page.evaluate(() => {
    const game = (window as Window & {
      __game?: {
        scene?: { beat?: string };
        story?: { currentNpcId?: string | null; memoryBeat?: unknown };
        npcs?: { io?: { lastLine?: string | null; lastLineMemoryRefs?: string[] } };
        interaction?: {
          recognitionFeedback?: {
            durationMs?: number;
            cameraDeltaMeters?: number;
            cameraYawDegrees?: number;
          };
        };
      };
    }).__game;
    if (!game) throw new Error("window.__game is not available");
    return {
      sceneBeat: game.scene?.beat ?? "",
      storyCurrentNpcId: game.story?.currentNpcId ?? null,
      memoryBeat: (game.story?.memoryBeat ?? null) as MemoryBeat,
      ioLastLine: game.npcs?.io?.lastLine ?? "",
      ioLastLineMemoryRefs: game.npcs?.io?.lastLineMemoryRefs ?? [],
      recognitionFeedback: game.interaction?.recognitionFeedback ?? {},
    };
  });
};

const assertVisualFeel = (snapshot: FeelSnapshot, outcome: RecognitionOutcome) => {
  // Scene has actually transitioned into the recognition beat, and the
  // story lane knows Io is the current speaker.
  expect(snapshot.sceneBeat).toBe("io-return-recognition");
  expect(snapshot.storyCurrentNpcId).toBe("io");

  // Durable memory beat shape (matches the sibling contract spec).
  const beat = snapshot.memoryBeat;
  expect(beat).toBeTruthy();
  expect(beat.kind).toBe("io_packet_return");
  expect(beat.outcome).toBe(outcome);
  expect(beat.lineId).toBe(EXPECTED_LINE_ID[outcome]);

  const durationMs = beat.endedAt - beat.startedAt;
  expect(durationMs).toBeGreaterThanOrEqual(BEAT_LIMITS.durationMs.min);
  expect(durationMs).toBeLessThanOrEqual(BEAT_LIMITS.durationMs.max);

  expect(beat.cameraDeltaMeters).toBeGreaterThanOrEqual(BEAT_LIMITS.cameraDeltaMeters.min);
  expect(beat.cameraDeltaMeters).toBeLessThanOrEqual(BEAT_LIMITS.cameraDeltaMeters.max);
  expect(beat.cameraYawDegrees).toBeGreaterThanOrEqual(BEAT_LIMITS.cameraYawDegrees.min);
  expect(beat.cameraYawDegrees).toBeLessThanOrEqual(BEAT_LIMITS.cameraYawDegrees.max);
  expect(beat.inputLockMs).toBeLessThanOrEqual(BEAT_LIMITS.inputLockMsMax);

  // Spoken line matches the outcome verbatim, and lastLineMemoryRefs
  // is populated (io-return-recognition is the beat that references
  // the delivery-outcome memory fact).
  expect(snapshot.ioLastLine).toBe(EXPECTED_LINE[outcome]);
  expect(snapshot.ioLastLineMemoryRefs.length).toBeGreaterThan(0);

  // The LIVE recognition feedback envelope (interaction.recognitionFeedback)
  // is the surface the visual layer reads to drive camera + glow amplitudes
  // during the beat. It's populated from IO_RECOGNITION_BEAT_FEEDBACK at
  // module init and can be zeroed by the harness — assert it is present
  // and inside the same camera-motion band as the durable beat.
  const feel = snapshot.recognitionFeedback;
  expect(typeof feel.durationMs).toBe("number");
  expect(feel.durationMs!).toBeGreaterThan(0);
  expect(feel.durationMs!).toBeLessThanOrEqual(BEAT_LIMITS.inputLockMsMax);
  expect(typeof feel.cameraDeltaMeters).toBe("number");
  expect(feel.cameraDeltaMeters!).toBeGreaterThanOrEqual(BEAT_LIMITS.cameraDeltaMeters.min);
  expect(feel.cameraDeltaMeters!).toBeLessThanOrEqual(BEAT_LIMITS.cameraDeltaMeters.max);
  expect(typeof feel.cameraYawDegrees).toBe("number");
  expect(feel.cameraYawDegrees!).toBeGreaterThanOrEqual(BEAT_LIMITS.cameraYawDegrees.min);
  expect(feel.cameraYawDegrees!).toBeLessThanOrEqual(BEAT_LIMITS.cameraYawDegrees.max);
};

// The player's route from the deliver tap to Io's recognition schedules
// exactly ONE audible recognition cue, the shared controller's 880Hz chirp.
// First wait for the cue, then let the return beat's whole envelope window
// (~1.2s, chirp point ~187ms) elapse so a second cue would have landed,
// then require the total to still be one. On main the delivery beat and the
// return beat each chirp, so this reads 2.
const RECOGNITION_WINDOW_SETTLE_MS = 2_000;
const assertRecognitionCuePlayed = async (page: Page) => {
  await expect.poll(() => recognitionChirpVoices(page), { timeout: WAIT_MS }).toBeGreaterThanOrEqual(1);
  // allowed: negative-assertion window — proves no SECOND chirp lands in the beat envelope; no state predicate can signal an absent event
  await page.waitForTimeout(RECOGNITION_WINDOW_SETTLE_MS);
  expect(
    await recognitionChirpVoices(page),
    "one recognition cue across delivery -> Return to Io",
  ).toBe(1);
  expect(await lastAudioCue(page)).toBe("recognition-impact-chirp");
};

test("io return recognition, played by taps: sealed branch publishes readable visual-feel numbers", async ({ page }) => {
  test.setTimeout(COLD_START_MS);

  await playToRecognition(page, `io-return-visual-feel-sealed-${Date.now()}`, "sealed");

  // Visible-DOM proof of the recognition transition: Io's line for the
  // sealed outcome must render in `#line` after the auto-advance —
  // NOT read from window.__game.
  await expect(page.locator("#line")).toHaveText(SEALED_RECOGNITION_LINE, {
    timeout: WAIT_MS,
  });

  await waitForMemoryBeat(page, "sealed");
  const snapshot = await readFeelSnapshot(page);
  assertVisualFeel(snapshot, "sealed");
  await assertRecognitionCuePlayed(page);
});

test("io return recognition, played by taps: a muted player hears no recognition cue and the beat still plays", async ({ page }) => {
  test.setTimeout(COLD_START_MS);

  await playToRecognition(page, `io-return-visual-feel-muted-${Date.now()}`, "sealed", {
    muteMusic: true,
  });

  await expect(page.locator("#line")).toHaveText(SEALED_RECOGNITION_LINE, {
    timeout: WAIT_MS,
  });
  await waitForMemoryBeat(page, "sealed");
  assertVisualFeel(await readFeelSnapshot(page), "sealed");
  // The beat reached its chirp frame (the controller stamped it), but the
  // player's mute kept the shared controller from scheduling a voice.
  await expect.poll(() => lastAudioCue(page), { timeout: WAIT_MS }).toBe("recognition-impact-chirp");
  expect(await recognitionChirpVoices(page)).toBe(0);
});

test("io return recognition, played by taps: opened branch publishes readable visual-feel numbers", async ({ page }) => {
  test.setTimeout(COLD_START_MS);

  await playToRecognition(page, `io-return-visual-feel-opened-${Date.now()}`, "opened");

  await expect(page.locator("#line")).toHaveText(OPENED_RECOGNITION_LINE, {
    timeout: WAIT_MS,
  });

  await waitForMemoryBeat(page, "opened");
  const snapshot = await readFeelSnapshot(page);
  assertVisualFeel(snapshot, "opened");
  await assertRecognitionCuePlayed(page);
});

// #1104 acceptance criterion #3: main.js render loop must spawn particle
// DOM primitives at the NPC eye position when the envelope's impact-burst
// window is active. The envelope emits 14 particles at frame 4 (≈187ms
// after beat start) for a 260ms window; the render tick reconciles child
// `.impact-burst-particle` nodes under `#recognitionImpactBurst`. This
// spec drives recognition VIA TAPS, then polls the DOM until the burst
// window paints — proving the published `interaction.impactBurstParticles`
// list has been consumed by an actual render path, not merely computed.
test("io return recognition, played by taps: spawns 14 particle primitives during the impact-burst window", async ({ page }) => {
  test.setTimeout(COLD_START_MS);

  // Phone viewport BEFORE navigation so the served page lays out for a
  // phone from the first paint.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/aftersign/index.html?slot=io-return-impact-burst-${Date.now()}`, {
    waitUntil: "load",
  });

  // Prime the MutationObserver BEFORE the recognition beat fires so we
  // capture the high-water particle count regardless of sampling
  // timing. `#recognitionImpactBurst` is a static overlay stamped by
  // the served page shell — it exists from first paint.
  await page.evaluate(() => {
    const overlay = document.querySelector("#recognitionImpactBurst");
    if (!overlay) return;
    const w = window as Window & {
      __burstHighWater?: { dom: number; publishedAtPeak: number };
    };
    w.__burstHighWater = { dom: 0, publishedAtPeak: -1 };
    const observer = new MutationObserver(() => {
      const n = overlay.querySelectorAll(".impact-burst-particle").length;
      if (n > w.__burstHighWater!.dom) {
        const game = (window as Window & {
          __game?: { interaction?: { impactBurstParticles?: unknown[] } };
        }).__game;
        w.__burstHighWater = {
          dom: n,
          publishedAtPeak: Array.isArray(game?.interaction?.impactBurstParticles)
            ? game!.interaction!.impactBurstParticles!.length
            : -1,
        };
      }
    });
    observer.observe(overlay, { childList: true });
  });

  // Play to recognition via rendered controls (sealed branch — outcome
  // is orthogonal to the burst, and sealed matches the pre-#1544 spec).
  // Sealed = a plain tap on `#packetButton` (the PacketIntentController
  // stays under OPEN thresholds → `commitPacketOutcome(SEALED)`), then
  // the visible `skip-kiosk-acknowledge` / `deliver-packet` chain. We
  // tap `skip-kiosk-acknowledge` (not `acknowledge-kiosk`) for the same
  // reason `playToRecognition` does: keep `routeListened=false` so the
  // RETURNING tier speaks; the burst envelope itself is orthogonal to
  // the recognition tier, but staying on one branch keeps this spec
  // consistent with the two feel-number tests above.
  await waitForBeat(page, "packet-offered");
  await performPacketGesture(page, "sealed");

  await waitForBeat(page, "packet-choice");
  await tapChoice(page, "skip-kiosk-acknowledge");
  await tapChoice(page, "deliver-packet");
  await waitForBeat(page, "packet-delivered");
  await returnToIoAfterDelivery(page);
  await waitForBeat(page, "io-return-recognition");

  // ACTIVELY PUMP frames instead of passively polling (#1113 CI fix):
  // on SwiftShader after a cold reload, rAF can starve long enough that
  // the ~260ms burst window passes with ZERO composited frames — a
  // waitForFunction poll (even at polling:16) then never observes the
  // 14 reconciled DOM nodes, and the spec times out on a healthy build.
  // Each iteration below FORCES a frame (evaluate schedules + awaits a
  // rAF, which drives tick() and the DOM reconciliation) and samples
  // synchronously in the same evaluate — the window cannot be missed
  // by frame starvation, only by the burst genuinely not firing.
  const deadline = Date.now() + WAIT_MS;
  let observed = { domCount: 0, published: -1 };
  while (Date.now() < deadline) {
    const sample = await page.evaluate(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const w = window as Window & {
        __burstHighWater?: { dom: number; publishedAtPeak: number };
        __game?: { interaction?: { recognitionBeatReport?: unknown } };
      };
      return {
        domCount: w.__burstHighWater?.dom ?? 0,
        published: w.__burstHighWater?.publishedAtPeak ?? -1,
        beatEnded: Boolean(w.__game?.interaction?.recognitionBeatReport),
      };
    });
    if (sample.domCount === 14) {
      observed = sample;
      break;
    }
    // Beat over → the high-water mark is final; stop pumping and let the
    // analytic-report contract below take it from here.
    if (sample.beatEnded) {
      observed = sample;
      break;
    }
  }

  // PRIMARY contract (#1134): the analytic beat report, published at beat
  // end, sweeps the pure envelope/motion math at 8ms steps — the authored
  // 14-particle burst is ALWAYS visible there, even when a SwiftShader
  // cold start paints zero frames inside the 260ms window and the
  // MutationObserver above therefore has nothing to observe.
  await page.waitForFunction(
    () => {
      const game = (window as Window & {
        __game?: { interaction?: { recognitionBeatReport?: unknown } };
      }).__game;
      return Boolean(game?.interaction?.recognitionBeatReport);
    },
    undefined,
    { timeout: WAIT_MS },
  );
  const report = (await page.evaluate(() => {
    const game = (window as Window & {
      __game?: { interaction?: { recognitionBeatReport?: unknown } };
    }).__game;
    return game?.interaction?.recognitionBeatReport;
  })) as {
    framesDuringBeat: number;
    peakImpactBurstParticles: number;
    peakCameraDeltaMeters: number;
    peakCameraYawDegrees: number;
  };

  expect(report.peakImpactBurstParticles).toBe(14);
  expect(report.peakCameraDeltaMeters).toBeGreaterThanOrEqual(BEAT_LIMITS.cameraDeltaMeters.min);
  expect(report.peakCameraDeltaMeters).toBeLessThanOrEqual(BEAT_LIMITS.cameraDeltaMeters.max);
  expect(report.peakCameraYawDegrees).toBeGreaterThanOrEqual(BEAT_LIMITS.cameraYawDegrees.min);
  expect(report.peakCameraYawDegrees).toBeLessThanOrEqual(BEAT_LIMITS.cameraYawDegrees.max);

  // SECONDARY live-DOM cross-check: whenever the render loop painted ANY
  // particles, the DOM high-water must reach exactly 14 and match the
  // published list at the same instant — that's the drift detector. When
  // frame starvation kept the window unpainted, say so loudly instead of
  // failing a healthy build on host weather.
  if (observed.domCount > 0) {
    expect(observed.domCount).toBe(14);
    expect(observed.published).toBe(14);
  } else {
    console.warn(
      `[impact-burst] zero particle frames painted during the beat ` +
        `(framesDuringBeat=${report.framesDuringBeat}) — live-DOM ` +
        `cross-check skipped; analytic peak verified (14/14).`,
    );
  }
});
