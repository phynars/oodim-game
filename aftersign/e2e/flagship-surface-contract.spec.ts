import { test, expect, type Page } from "@playwright/test";
import { dropDeliveryAutoAdvance, forceSaveUntilClean } from "./helpers/deliveryTimer";
import { returnToIoAfterDelivery } from "./helpers/returnToIo";

import {
  IO_RETURN_LINES,
  IO_RETURN_MEMORY_ID,
  assertDurableSaveLoaded,
  assertNpcReferencesPriorMemory,
  assertSerializableFlagshipSurface,
  assertStoryBeatTransition,
  type FlagshipBreakMode,
  type FlagshipGameSurface,
} from "../../e2e-shared/flagshipStoryStateContract";

// Cold-start budget: SwiftShader init + first WebGL context.
const COLD_START_MS = 90_000;
const WAIT_MS = 60_000;

declare global {
  interface Window {
    __game?: FlagshipGameSurface;
  }
}

// The single flagship harness spec that consumes the shared contract in
// e2e-shared/flagshipStoryStateContract.ts. Nothing else imports the
// shared contract yet, so this spec keeps every export in the contract
// tied to a load-bearing consumer.
//
// Phase status:
//   - Phase 2 (#565): ACTIVE test below verifies delivery.id/outcome +
//     input helpers (`waitForStoryIdle`, `forceSave`, `forceReload`) +
//     callable choice ids (`keep-sealed`, `deliver-packet`, `return-to-io`).
//   - Phase 3/4: NPC memory and durable save/load are active harness gates;
//     default mode must stay green, and FLAGSHIP_BREAK_MODE proves the same
//     assertions fail under intentional red-polarity regressions.
//   - M2-E1 (#735): ACTIVE test below proves a second route-attention memory
//     chains onto Io's packet memory only after both memories survive a reload.
//
// GREEN-LANE SAFETY (review on #648): every assertion in the ACTIVE
// tests below targets the impl surface that exists at HEAD in
// aftersign/index.html. Signatures match the contract doc
// (docs/flagship/story-state-contract.md lines 87-89): forceSave() takes
// no arguments; forceReload takes { clearLocalState?: boolean } only.
// Per-test isolation uses a unique ?slot= query param (the impl keys
// localStorage by slot), never an invented forceSave/forceReload arg.

const BREAK_MODES: readonly FlagshipBreakMode[] = [
  "drop-memory",
  "wrong-io-line",
  "local-only-save",
  // #1180 M-ORRA-E1: promotes the `orra-io-contamination` red mode
  // from the jsdom harness onto the served surface. The default lane
  // asserts Io's returning-session line is UNPERTURBED by Orra memory
  // (lit/spared vigil); this mode inverts Io's `speakAsSealed` iff
  // Orra has recognized, so the same assertion turns RED end-to-end.
  // Feeds done-gate #1173.
  "orra-io-contamination",
] as const;

type IoPacketOutcome = "sealed" | "opened";
// SecondAction matches aftersign/src/state-contract.ts:
//   "done"    — player called `acknowledge-kiosk` before delivery.
//   "skipped" — player called `skip-kiosk-acknowledge`, OR never chose
//               (deliverPacket() normalizes null → "skipped" at fact-mint).
type IoSecondAction = "done" | "skipped";

// The RUNTIME memory-beat shape published on `story.memoryBeat` at the
// io-return-recognition beat. Source of truth is
// aftersign/src/state-contract.ts (interface MemoryBeat) and
// aftersign/index.html publishState (state.story.memoryBeat = { … }).
// The keys here are the ONLY keys the impl publishes — the earlier draft
// of this test asserted `rememberedAction` and hyphenated route lineIds
// that the runtime never publishes, so it could not have gone green.
type StoryMemoryBeat = {
  kind?: string;
  outcome?: IoPacketOutcome;
  lineId?: string;
  secondAction?: IoSecondAction;
  memory_ref?: string | null;
  secondAction_memory_ref?: string | null;
};

type M2Surface = FlagshipGameSurface & {
  story?: {
    memoryBeat?: StoryMemoryBeat | null;
  };
};

// The two recognition line ids the runtime is ALLOWED to publish. Mirrors
// `IoRecognitionLineId` in aftersign/src/state-contract.ts. There is no
// "route-attention" line-id variant at HEAD; the route-attention fact is
// durable memory (surfaces as `secondAction_memory_ref`) but is NOT the
// line Io speaks.
const IO_RECOGNITION_LINE_ID: Record<IoPacketOutcome, string> = {
  sealed: "io_return_packet_sealed",
  opened: "io_return_packet_opened",
};

function currentBreakMode(): FlagshipBreakMode | null {
  const raw = process.env.FLAGSHIP_BREAK_MODE;
  if (!raw) return null;
  if ((BREAK_MODES as readonly string[]).includes(raw)) {
    return raw as FlagshipBreakMode;
  }
  throw new Error(
    `Unknown FLAGSHIP_BREAK_MODE='${raw}'. Expected one of: ${BREAK_MODES.join(", ")}.`,
  );
}

async function waitForVersion(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__game?.version === 1, undefined, {
    timeout: WAIT_MS,
  });
}

async function readSurface(page: Page): Promise<FlagshipGameSurface> {
  await waitForVersion(page);
  return page.evaluate(() => window.__game as FlagshipGameSurface);
}

function watchPageErrors(page: Page, label: string): void {
  page.on("pageerror", (err) => {
    // eslint-disable-next-line no-console
    console.error(`[aftersign ${label}] pageerror:`, err.message);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      // eslint-disable-next-line no-console
      console.error(`[aftersign ${label}] console.error:`, msg.text());
    }
  });
}

async function chooseAndWait(page: Page, choiceId: string): Promise<void> {
  await page.evaluate((id) => window.__game!.input.choose(id), choiceId);
  await page.evaluate(() => window.__game!.input.waitForStoryIdle());
}

async function waitForStoryIdle(page: Page): Promise<void> {
  await page.evaluate(() => window.__game!.input.waitForStoryIdle());
}

async function clickChoiceViaDom(page: Page, variants: readonly string[]): Promise<void> {
  const clicked = await page.evaluate((candidates) => {
    const nodes = Array.from(
      document.querySelectorAll<HTMLElement>("button, [role='button'], [data-choice-id], [data-choice], [data-choiceid]"),
    );
    const lowered = candidates.map((entry) => entry.toLowerCase());

    const normalize = (value: string | null | undefined): string =>
      (value ?? "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();

    for (const node of nodes) {
      const text = normalize(node.textContent);
      const attrs = [
        normalize(node.getAttribute("data-choice-id")),
        normalize(node.getAttribute("data-choice")),
        normalize(node.getAttribute("data-choiceid")),
        normalize(node.getAttribute("aria-label")),
        normalize(node.id),
        text,
      ].filter(Boolean);

      const matches = lowered.some((needle) => attrs.some((hay) => hay.includes(needle)));
      if (!matches) continue;

      node.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1, button: 0, buttons: 1 }));
      node.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 1, button: 0, buttons: 0 }));
      node.click();
      return true;
    }

    return false;
  }, variants);

  expect(clicked, `Expected DOM control for one of [${variants.join(", ")}]`).toBe(true);
}

// Holds a DOM control for `holdMs` and injects a pointermove with a
// configurable pull (default 12px) partway through. Open now requires
// `min(holdProgress, pullProgress)` past both thresholds (aftersign/src/
// packetIntent.ts): a raw pointerdown → wait → pointerup delivers zero
// pull, so pullProgress stays 0 and the gesture stays SEALED regardless
// of hold length. The 12px default sits inside the (10, 14] window:
// past OPEN_PULL_MIN_PX=10 (inclusive open) and inside DRIFT_CANCEL_PX=14
// (strict cancel). Callers that want to prove the SEALED path can pass
// pullPx=0 explicitly.
async function holdChoiceViaDom(
  page: Page,
  variants: readonly string[],
  holdMs: number,
  pullPx = 12,
): Promise<void> {
  const held = await page.evaluate(
    async ({ candidates, ms, pull }) => {
      const nodes = Array.from(
        document.querySelectorAll<HTMLElement>("button, [role='button'], [data-choice-id], [data-choice], [data-choiceid]"),
      );
      const lowered = candidates.map((entry) => entry.toLowerCase());

      const normalize = (value: string | null | undefined): string =>
        (value ?? "")
          .toLowerCase()
          .replace(/\s+/g, " ")
          .trim();

      for (const node of nodes) {
        const text = normalize(node.textContent);
        const attrs = [
          normalize(node.getAttribute("data-choice-id")),
          normalize(node.getAttribute("data-choice")),
          normalize(node.getAttribute("data-choiceid")),
          normalize(node.getAttribute("aria-label")),
          normalize(node.id),
          text,
        ].filter(Boolean);
        const matches = lowered.some((needle) => attrs.some((hay) => hay.includes(needle)));
        if (!matches) continue;

        // Anchor the pointer at the button's center so the pointermove
        // delta below is a real pull relative to the press point, not a
        // sum with the button's own coordinates.
        const rect = node.getBoundingClientRect();
        const startX = rect.left + rect.width / 2;
        const startY = rect.top + rect.height / 2;

        node.dispatchEvent(
          new PointerEvent("pointerdown", {
            bubbles: true,
            pointerId: 1,
            button: 0,
            buttons: 1,
            pointerType: "touch",
            isPrimary: true,
            clientX: startX,
            clientY: startY,
          }),
        );

        // Inject the pull ~halfway through the hold. PacketIntentController
        // reads distance-from-press, so a single pointermove is enough —
        // the delta persists until pointerup.
        if (pull > 0) {
          await new Promise((resolve) => setTimeout(resolve, Math.max(0, Math.floor(ms / 2))));
          node.dispatchEvent(
            new PointerEvent("pointermove", {
              bubbles: true,
              pointerId: 1,
              button: 0,
              buttons: 1,
              pointerType: "touch",
              isPrimary: true,
              clientX: startX + pull,
              clientY: startY,
            }),
          );
          await new Promise((resolve) => setTimeout(resolve, Math.max(0, ms - Math.floor(ms / 2))));
        } else {
          await new Promise((resolve) => setTimeout(resolve, ms));
        }

        node.dispatchEvent(
          new PointerEvent("pointerup", {
            bubbles: true,
            pointerId: 1,
            button: 0,
            buttons: 0,
            pointerType: "touch",
            isPrimary: true,
            clientX: startX + (pull > 0 ? pull : 0),
            clientY: startY,
          }),
        );
        node.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        return true;
      }

      return false;
    },
    { candidates: variants, ms: holdMs, pull: pullPx },
  );

  expect(held, `Expected holdable DOM control for one of [${variants.join(", ")}]`).toBe(true);
}

// Play the packet-choice beat. `secondAction` records the second deliberate
// kiosk action BEFORE `deliver-packet` mints the route-attention MemoryFact
// (docs/flagship/story-state-contract.md lines 22-28). Passing `null` skips
// the acknowledge step entirely — the runtime normalizes that to "skipped"
// at fact-mint time, which is the absence-of-action branch.
async function completePacketBeat(
  page: Page,
  outcome: IoPacketOutcome,
  secondAction: IoSecondAction | null,
): Promise<void> {
  await chooseAndWait(page, outcome === "sealed" ? "keep-sealed" : "open-packet");
  if (secondAction === "done") {
    await chooseAndWait(page, "acknowledge-kiosk");
  } else if (secondAction === "skipped") {
    await chooseAndWait(page, "skip-kiosk-acknowledge");
  }
  await chooseAndWait(page, "deliver-packet");
}

async function persistAndClearReload(page: Page): Promise<void> {
  // The callers need deliverPacket()'s auto-advance (it publishes the
  // memory beat), so the timer stays and the save is repeated until clean.
  await forceSaveUntilClean(page, WAIT_MS);
  await page.evaluate(() => window.__game!.input.forceReload({ clearLocalState: true }));
  await readSurface(page);
}

// The memory beat publishes ~1180ms after the recognition beat is reached,
// on a setTimeout (see aftersign/e2e/io-recognition-memory-beat-contract.spec.ts).
// Await a non-null beat for the expected outcome before asserting on it.
async function waitForMemoryBeat(
  page: Page,
  expectedOutcome: IoPacketOutcome,
): Promise<StoryMemoryBeat> {
  const handle = await page.waitForFunction(
    (outcome) => {
      const game = window.__game as (M2Surface & FlagshipGameSurface) | undefined;
      const beat = game?.story?.memoryBeat ?? null;
      return beat && beat.outcome === outcome ? beat : null;
    },
    expectedOutcome,
    { timeout: WAIT_MS },
  );
  return (await handle.jsonValue()) as StoryMemoryBeat;
}

function assertChainedMemoryBeat(
  memoryBeat: StoryMemoryBeat,
  outcome: IoPacketOutcome,
  secondAction: IoSecondAction,
): void {
  // The published beat MUST carry the durable delivery-outcome line for the
  // packet outcome AND the recorded second-action, both under one player id.
  expect(memoryBeat.outcome).toBe(outcome);
  expect(memoryBeat.lineId).toBe(IO_RECOGNITION_LINE_ID[outcome]);
  expect(memoryBeat.secondAction).toBe(secondAction);
  // Both memory refs are minted at deliver-packet and survive reload, so at
  // recognition they must be non-null strings — this is the "chained" proof:
  // packet outcome + second action live under one MemoryBeat.
  expect(typeof memoryBeat.memory_ref).toBe("string");
  expect(memoryBeat.memory_ref).toBeTruthy();
  expect(typeof memoryBeat.secondAction_memory_ref).toBe("string");
  expect(memoryBeat.secondAction_memory_ref).toBeTruthy();
  // The two refs must be distinct facts — chaining, not aliasing.
  expect(memoryBeat.memory_ref).not.toBe(memoryBeat.secondAction_memory_ref);
}

function assertSkippedSecondActionMemoryBeat(
  memoryBeat: StoryMemoryBeat,
  outcome: IoPacketOutcome,
): void {
  // Player never called acknowledge-kiosk / skip-kiosk-acknowledge —
  // #2437 removed the null → SKIPPED normalization in `memoryFacts()`,
  // so NO route-attention fact lands in durable memory on a no-tap run.
  // `memoryRefsFromMemory` therefore returns `secondAction: null`, which
  // the beat publishes as `secondAction_memory_ref === null`. The beat's
  // own `secondAction` field still reads "skipped" because
  // `secondActionFromMemory` falls back to SKIPPED when the fact is
  // absent — that fallback is a published surface default, not a durable
  // record. The outcome ref remains minted + published.
  expect(memoryBeat.outcome).toBe(outcome);
  expect(memoryBeat.lineId).toBe(IO_RECOGNITION_LINE_ID[outcome]);
  expect(memoryBeat.secondAction).toBe("skipped");
  expect(typeof memoryBeat.memory_ref).toBe("string");
  expect(memoryBeat.memory_ref).toBeTruthy();
  expect(memoryBeat.secondAction_memory_ref).toBeNull();
}

test.describe("AFTERSIGN flagship surface contract (shared)", () => {
  test.describe.configure({ mode: "serial" });

  test("phase-2 surface: delivery outcome + input helpers", async ({ page }) => {
    test.setTimeout(COLD_START_MS);
    watchPageErrors(page, "phase-2-surface");

    await page.goto(`/aftersign/?slot=flagship-phase2-${Date.now()}`, { waitUntil: "load" });
    await waitForVersion(page);

    const initial = await page.evaluate(() => ({
      delivery: window.__game?.delivery,
      hasChoose: typeof window.__game?.input?.choose === "function",
      hasWaitForStoryIdle: typeof window.__game?.input?.waitForStoryIdle === "function",
      hasForceSave: typeof window.__game?.input?.forceSave === "function",
      hasForceReload: typeof window.__game?.input?.forceReload === "function",
    }));

    expect(initial.delivery?.id).toBe("blue-packet");
    expect(initial.delivery?.outcome).toBe("unknown");
    expect(initial.hasChoose).toBe(true);
    expect(initial.hasWaitForStoryIdle).toBe(true);
    expect(initial.hasForceSave).toBe(true);
    expect(initial.hasForceReload).toBe(true);

    await page.evaluate(() => window.__game!.input.choose("keep-sealed"));
    await page.evaluate(() => window.__game!.input.waitForStoryIdle());
    await page.evaluate(() => window.__game!.input.choose("deliver-packet"));
    await page.evaluate(() => window.__game!.input.waitForStoryIdle());

    const afterDeliver = await page.evaluate(() => ({
      outcome: window.__game?.delivery?.outcome,
    }));
    expect(afterDeliver.outcome).toBe("sealed");

    // forceSave() takes no args; forceReload honors { clearLocalState }
    // per the contract doc. WITHOUT clearLocalState the reload restores
    // the persisted beat ("packet-delivered") — the recognition beat is
    // reachable from there because packet.delivered + memory both
    // survived. This drives the impl's real advance() guard.
    await page.evaluate(() => window.__game!.input.forceSave());
    await page.evaluate(() => window.__game!.input.forceReload());
    await page.evaluate(() => window.__game!.input.choose("return-to-io"));
    await page.evaluate(() => window.__game!.input.waitForStoryIdle());

    const afterReturn = await page.evaluate(() => ({
      beat: window.__game?.scene?.beat,
    }));
    expect(afterReturn.beat).toBe("io-return-recognition");
  });

  test("npc-memory round-trip: Io recognizes sealed and opened prior sessions", async ({ page }) => {
    test.setTimeout(COLD_START_MS);
    watchPageErrors(page, "npc-memory-roundtrip");
    const breakMode = currentBreakMode();
    // Each iteration delivers, then forceSaves and waits for
    // `save.dirty === false`; session B returns through `return-to-io`.
    await dropDeliveryAutoAdvance(page);

    for (const outcome of ["sealed", "opened"] as const) {
      // Wrap each iteration in a labeled step so a Playwright trace
      // (retain-on-failure in playwright.config.ts) makes it obvious
      // WHICH iteration failed — the reviewer on #757 could not read
      // the failing job's log, and without a labeled step the trace
      // would just show a bare assertion inside an anonymous for-loop.
      await test.step(`npc-memory round-trip: prior outcome=${outcome}`, async () => {
        const slot = `flagship-memory-${outcome}-${Date.now()}`;
        const url = `/aftersign/?slot=${slot}`;

        // Session A: choose an outcome + forceSave.
        await page.goto(url, { waitUntil: "load" });
        await readSurface(page);

        await page.evaluate(
          (choiceId) => window.__game!.input.choose(choiceId),
          outcome === "sealed" ? "keep-sealed" : "open-packet",
        );
        await page.evaluate(() => window.__game!.input.waitForStoryIdle());
        await page.evaluate(() => window.__game!.input.choose("deliver-packet"));
        await page.evaluate(() => window.__game!.input.waitForStoryIdle());

        await page.evaluate(() => window.__game!.input.forceSave());
        await page.waitForFunction(() => window.__game?.save.dirty === false, undefined, {
          timeout: WAIT_MS,
        });

        // After forceSave, the impl's deliverPacket() 1180ms setTimeout
        // may (or may not) have promoted the beat to io-return-recognition
        // already. Session B's clearLocalState reload zeros the live
        // state, then choose("return-to-io") advances off the durable
        // packet-delivered save. Either persisted beat is fine for the
        // round-trip proof — the invariant is memory + line, not which
        // beat the timer landed on.

        // Session B: clearLocalState reload + return-to-io.
        await page.evaluate(() => window.__game!.input.forceReload({ clearLocalState: true }));
        await readSurface(page);
        await page.evaluate(() => window.__game!.input.choose("return-to-io"));
        await page.evaluate(() => window.__game!.input.waitForStoryIdle());

        const returning = await readSurface(page);
        assertSerializableFlagshipSurface(returning);

        if (breakMode === "drop-memory") {
          let didThrow = false;
          try {
            assertNpcReferencesPriorMemory(returning, outcome);
          } catch {
            didThrow = true;
          }
          expect(
            didThrow,
            `FLAGSHIP_BREAK_MODE=drop-memory must cause assertNpcReferencesPriorMemory to fail for ${outcome}; it did not — the break mode is not wired up.`,
          ).toBe(true);
          return;
        }

        if (breakMode === "wrong-io-line") {
          let didThrow = false;
          try {
            assertNpcReferencesPriorMemory(returning, outcome);
          } catch {
            didThrow = true;
          }
          expect(
            didThrow,
            `FLAGSHIP_BREAK_MODE=wrong-io-line must cause assertNpcReferencesPriorMemory to fail for ${outcome}; it did not.`,
          ).toBe(true);
          return;
        }

        // Pin the beat before the line assertions — if the assertion
        // fails, the annotation makes the failure self-describing
        // (which iteration, what beat, what line) instead of a bare
        // "expected substring" without context.
        expect(
          returning.scene.beat,
          `[outcome=${outcome}] expected scene.beat to advance to io-return-recognition after return-to-io; got '${returning.scene.beat}'`,
        ).toBe("io-return-recognition");

        assertNpcReferencesPriorMemory(returning, outcome);
        expect(
          IO_RETURN_LINES[outcome],
          `[outcome=${outcome}] expected lastLine to be a canonical recognition line (ioRecognitionDialogue.ts); got: ${returning.npcs.io.lastLine}`,
        ).toContain(returning.npcs.io.lastLine);
        expect(
          returning.npcs.io.lastLineMemoryRefs,
          `[outcome=${outcome}] expected lastLineMemoryRefs to contain '${IO_RETURN_MEMORY_ID[outcome]}'; got: [${returning.npcs.io.lastLineMemoryRefs.join(", ")}]`,
        ).toContain(IO_RETURN_MEMORY_ID[outcome]);
        expect(returning.save.lastLoadProof.source).toBe("server");
      });
    }
  });

  test("M2-E1: Io chains packet outcome + second-action memory across a durable reload", async ({ page }) => {
    test.setTimeout(COLD_START_MS);
    watchPageErrors(page, "m2-e1-chained-memory");
    const breakMode = currentBreakMode();

    for (const outcome of ["sealed", "opened"] as const) {
      // Session A — record BOTH the packet outcome and an explicit
      // second-action ("done" via acknowledge-kiosk), then durable-save +
      // hard reload (clearLocalState). If the chain is real, session B
      // rehydrates both facts under one player id off the authoritative
      // save alone.
      const chainedSlot = `flagship-m2-${outcome}-chained-${Date.now()}`;
      const chainedUrl = `/aftersign/?slot=${chainedSlot}`;

      await page.goto(chainedUrl, { waitUntil: "load" });
      await readSurface(page);
      await completePacketBeat(page, outcome, "done");
      await persistAndClearReload(page);
      await chooseAndWait(page, "return-to-io");

      const chainedReturn = await readSurface(page);
      assertSerializableFlagshipSurface(chainedReturn);

      // Both durable memory facts must be back on Io after the hard reload.
      const chainedFactKinds = chainedReturn.npcs.io.memory.map((fact) => fact.kind);
      expect(chainedFactKinds).toContain("delivery-outcome");
      expect(chainedFactKinds).toContain("route-attention");

      const chainedBeat = await waitForMemoryBeat(page, outcome);

      if (breakMode === "drop-memory" || breakMode === "wrong-io-line") {
        let didThrow = false;
        try {
          assertChainedMemoryBeat(chainedBeat, outcome, "done");
        } catch {
          didThrow = true;
        }
        expect(
          didThrow,
          `FLAGSHIP_BREAK_MODE=${breakMode} must make the chained memory-beat assertion fail for ${outcome}; it did not.`,
        ).toBe(true);
        continue;
      }

      assertChainedMemoryBeat(chainedBeat, outcome, "done");

      // Contrast branch — same packet outcome, but the player never called
      // acknowledge-kiosk/skip-kiosk-acknowledge. #2437: deliverPacket no
      // longer normalizes null → "skipped" at fact-mint, so the no-tap
      // branch durably stores ONLY the delivery-outcome fact; the beat's
      // `secondAction_memory_ref` surfaces as null, while
      // `secondAction` still reads "skipped" via secondActionFromMemory's
      // absence fallback. The chained vs skipped runs now differ in BOTH
      // the recorded second action and whether the second-action ref was
      // minted — a stronger proof that player input reaches the beat.
      const skippedSlot = `flagship-m2-${outcome}-skipped-${Date.now()}`;
      const skippedUrl = `/aftersign/?slot=${skippedSlot}`;

      await page.goto(skippedUrl, { waitUntil: "load" });
      await readSurface(page);
      await completePacketBeat(page, outcome, null);
      await persistAndClearReload(page);
      await chooseAndWait(page, "return-to-io");

      const skippedReturn = await readSurface(page);
      assertSerializableFlagshipSurface(skippedReturn);

      const skippedBeat = await waitForMemoryBeat(page, outcome);
      assertSkippedSecondActionMemoryBeat(skippedBeat, outcome);
      // The two runs share an outcome but MUST differ on secondAction —
      // otherwise the recorded input isn't reaching the beat.
      expect(skippedBeat.secondAction).not.toBe(chainedBeat.secondAction);
    }
  });

  // M-WIRE-EINT integration gate (#1004), CONTRACT LANDED (#1127):
  // the original wait demanded `beat === "io-return-recognition"` AND
  // `hapticScale > 1` in the SAME poll — but the haptic cue is a ~54ms
  // window that closes ≈1000ms before the beat transition, so no
  // satisfying instant existed and the spec carried a test.fail marker.
  // The runtime now publishes `interaction.recognitionBeatReport` at
  // beat end (same tick as the beat transition): analytic peaks of every
  // cue sampled from the pure envelope math at 8ms steps over the beat's
  // own timeline. The report is frame-independent — SwiftShader rAF
  // starvation cannot hide a cue — so this spec waits for the beat AND
  // the report together, then asserts the AUTHORED peaks.
  test("M-WIRE-EINT integration: served offer → preserve/open → deliver → reload → return-next-session", async ({ page }) => {
    test.setTimeout(COLD_START_MS);
    watchPageErrors(page, "m-wire-eint-served-flow");

    type RecognitionBeatReportSnapshot = {
      beatDurationMs: number;
      framesDuringBeat: number;
      peakSignGlowPx: number;
      peakSealGlowPx: number;
      peakRainRimAlpha: number;
      peakHapticScale: number;
      peakWarmth: number;
      peakImpactBurstParticles: number;
    };

    for (const outcome of ["sealed", "opened"] as const) {
      await test.step(`served flow outcome=${outcome}`, async () => {
        const slot = `flagship-wire-eint-${outcome}-${Date.now()}`;
        await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
        await waitForVersion(page);

        const offered = await readSurface(page);
        expect(["arrival", "packet-offered"]).toContain(offered.scene.beat);
        expect(offered.delivery.id).toBe("blue-packet");
        expect(offered.delivery.outcome).toBe("unknown");

        if (outcome === "sealed") {
          await clickChoiceViaDom(page, ["keep-sealed", "preserve", "seal"]);
          await waitForStoryIdle(page);
        } else {
          // The served surface has NO cancel/inspect buttons — packet
          // deliberation IS the hold gesture (aftersign/src/packetIntent.ts):
          // releasing before HOLD_TO_OPEN_MS (450ms) preserves the seal,
          // holding past it commits OPENED. Exercise both verdicts the way
          // a stranger's thumb would: a hesitant short hold first, then
          // the committed long hold.
          await holdChoiceViaDom(page, ["open-packet", "open packet", "open"], 200);
          await waitForStoryIdle(page);
          const afterShortHold = await readSurface(page);
          expect(afterShortHold.delivery.outcome).toBe("unknown");

          await holdChoiceViaDom(page, ["open-packet", "open packet", "open"], 900);
          await waitForStoryIdle(page);
        }

        await clickChoiceViaDom(page, ["deliver-packet", "deliver packet", "deliver"]);
        await waitForStoryIdle(page);

        const delivered = await readSurface(page);
        expect(delivered.delivery.outcome).toBe(outcome);

        // #3147: delivery stops at packet-delivered until the player taps
        // the visible "Return to Io" control.
        await returnToIoAfterDelivery(page);

        // The beat transition and the analytic report land in the same
        // beat-end tick, so BOTH are stably observable together — unlike
        // the transient live cues the old predicate raced (#1127).
        await page.waitForFunction(
          () => {
            const game = window.__game as
              | (FlagshipGameSurface & {
                  interaction?: { recognitionBeatReport?: unknown };
                })
              | undefined;
            return (
              game?.scene?.beat === "io-return-recognition" &&
              Boolean(game?.interaction?.recognitionBeatReport)
            );
          },
          undefined,
          { timeout: WAIT_MS },
        );

        const report = (await page.evaluate(() => {
          const game = window.__game as unknown as {
            interaction?: { recognitionBeatReport?: unknown };
          };
          return game.interaction?.recognitionBeatReport;
        })) as RecognitionBeatReportSnapshot;

        // Authored-feel peaks over the whole beat: the kiosk sign glowed,
        // and the haptic pulse fired (hapticScale rises above 1 only
        // inside its ~54ms cue window — invisible to instant sampling,
        // guaranteed visible to the analytic sweep).
        expect(report.peakSignGlowPx).toBeGreaterThan(0);
        expect(report.peakHapticScale).toBeGreaterThan(1);
        expect(report.beatDurationMs).toBeGreaterThan(0);

        await forceSaveUntilClean(page, WAIT_MS);
        await page.evaluate(() => window.__game!.input.forceReload({ clearLocalState: true }));
        await readSurface(page);
        await waitForStoryIdle(page);

        // The durable save is taken DURING the recognition beat, so the
        // authoritative reload restores straight INTO io-return-recognition
        // — Io is already speaking the returning line and no return-to-io
        // choice is offered. Click the control only when the reload lands
        // earlier in the story (both paths prove the durable memory
        // crossed the hard reload).
        const afterReload = await readSurface(page);
        if (afterReload.scene.beat !== "io-return-recognition") {
          await clickChoiceViaDom(page, ["return-to-io", "return to io", "return next session", "return"]);
          await waitForStoryIdle(page);
        }

        const returning = await readSurface(page);
        expect(returning.scene.beat).toBe("io-return-recognition");
        expect(IO_RETURN_LINES[outcome]).toContain(returning.npcs.io.lastLine);
      });
    }
  });

  test("recognition DOM feedback activates at the beat and resets", async ({ page }) => {
    test.setTimeout(COLD_START_MS);
    watchPageErrors(page, "recognition-dom-feedback");

    // Runtime shape published on `interaction.recognitionDomFeedback`
    // (aftersign/main.js publishState/snapshot; values computed in
    // aftersign/recognition-dom-feedback.js applyRecognitionDomFeedback).
    type RecognitionDomFeedbackSnapshot = {
      active: boolean;
      signGlowPx: number;
      sealGlowPx: number;
      rainRimAlpha: number;
      hapticScale: number;
      warmth: number;
    };
    const slot = `flagship-dom-feedback-${Date.now()}`;
    await page.goto(`/aftersign/?slot=${slot}`, { waitUntil: "load" });
    await readSurface(page);

    // Drive to the recognition beat off a durable save: choose + deliver,
    // persist, hard-reload with cleared local state, then return-to-io.
    await chooseAndWait(page, "keep-sealed");
    await chooseAndWait(page, "deliver-packet");
    await persistAndClearReload(page);
    await chooseAndWait(page, "return-to-io");

    // Activation proof (#1127 family): wait for the analytic beat report
    // published at beat end instead of racing a LIVE mid-beat instant —
    // on a starved SwiftShader host no frame may publish inside the
    // window where active && signGlow && rainRim all overlap, and this
    // wait then times out on a healthy build. The report's peaks are the
    // AUTHORED cue values, frame-independent.
    await page.waitForFunction(
      () => {
        const game = window.__game as
          | (FlagshipGameSurface & {
              interaction?: { recognitionBeatReport?: unknown };
            })
          | undefined;
        return Boolean(game?.interaction?.recognitionBeatReport);
      },
      undefined,
      { timeout: WAIT_MS },
    );

    const beatReport = (await page.evaluate(() => {
      const game = window.__game as unknown as {
        interaction?: { recognitionBeatReport?: unknown };
      };
      return game.interaction?.recognitionBeatReport;
    })) as { peakSignGlowPx: number; peakRainRimAlpha: number };

    // signGlowPx formula base is 8 (recognition-dom-feedback.js), so any
    // active instant computes a strictly positive glow.
    expect(beatReport.peakSignGlowPx).toBeGreaterThan(0);
    expect(beatReport.peakRainRimAlpha).toBeGreaterThan(0);

    // Hard reload with cleared local state must reset the feedback to its
    // inert shape (aftersign/main.js reset path zeroes the object and
    // clears the DOM custom properties via clearRecognitionDomFeedback).
    // The reset is synchronous (src/runtime/recognitionReloadReset.js), so
    // read the snapshot in the SAME evaluate the reload resolves in — no
    // RAF tick may run the inert-baseline guard for us.
    const sameTick = (await page.evaluate(async () => {
      await window.__game!.input.forceReload({ clearLocalState: true });
      const game = window.__game as unknown as {
        interaction?: { recognitionDomFeedback?: unknown };
      };
      return { feedback: game.interaction?.recognitionDomFeedback };
    })) as { feedback: RecognitionDomFeedbackSnapshot };
    expect(sameTick.feedback).toEqual({
      active: false,
      signGlowPx: 0,
      sealGlowPx: 0,
      rainRimAlpha: 0,
      hapticScale: 1,
      warmth: 0,
    });
    await readSurface(page);

    await page.waitForFunction(
      () => {
        const game = window.__game as
          | (FlagshipGameSurface & {
              interaction?: { recognitionDomFeedback?: { active?: boolean } };
            })
          | undefined;
        return game?.interaction?.recognitionDomFeedback?.active === false;
      },
      undefined,
      { timeout: WAIT_MS },
    );

    const resetFeedback = await page.evaluate(() => {
      const game = window.__game as unknown as {
        interaction?: { recognitionDomFeedback?: unknown };
      };
      return game.interaction?.recognitionDomFeedback;
    }) as RecognitionDomFeedbackSnapshot;

    expect(resetFeedback.active).toBe(false);
    expect(resetFeedback.signGlowPx).toBe(0);
    expect(resetFeedback.rainRimAlpha).toBe(0);
  });

  test("durable save/load: authoritative reload survives clearLocalState", async ({ page }) => {
    test.setTimeout(COLD_START_MS);
    watchPageErrors(page, "durable-save-load");
    const breakMode = currentBreakMode();

    const slot = `flagship-durable-${Date.now()}`;
    const url = `/aftersign/?slot=${slot}`;

    // Deliver, then forceSave + a wait for `save.dirty === false`, then a
    // before/after comparison that must not move under the timer.
    await dropDeliveryAutoAdvance(page);
    await page.goto(url, { waitUntil: "load" });
    await readSurface(page);

    await page.evaluate(() => window.__game!.input.choose("keep-sealed"));
    await page.evaluate(() => window.__game!.input.waitForStoryIdle());
    await page.evaluate(() => window.__game!.input.choose("deliver-packet"));
    await page.evaluate(() => window.__game!.input.waitForStoryIdle());

    await page.evaluate(() => window.__game!.input.forceSave());
    await page.waitForFunction(() => window.__game?.save.dirty === false, undefined, {
      timeout: WAIT_MS,
    });

    const beforeReload = await readSurface(page);
    assertSerializableFlagshipSurface(beforeReload);

    expect(beforeReload.save.authority).toBe("server");
    expect(beforeReload.delivery.outcome).toBe("sealed");
    expect(beforeReload.save.dirty).toBe(false);

    await page.evaluate(() => window.__game!.input.forceReload({ clearLocalState: true }));
    const afterReload = await readSurface(page);

    if (breakMode === "local-only-save") {
      let didThrow = false;
      try {
        assertDurableSaveLoaded(beforeReload, afterReload);
      } catch {
        didThrow = true;
      }
      expect(
        didThrow,
        "FLAGSHIP_BREAK_MODE=local-only-save must cause assertDurableSaveLoaded to fail; it did not.",
      ).toBe(true);
      return;
    }

    assertDurableSaveLoaded(beforeReload, afterReload);
  });

  test("story-state invariant: sealed delivery advances the authored beats", async ({ page }) => {
    test.setTimeout(COLD_START_MS);
    watchPageErrors(page, "story-state-invariant");
    const breakMode = currentBreakMode();

    await page.goto(`/aftersign/?slot=flagship-story-${Date.now()}`, { waitUntil: "load" });

    const initial = await readSurface(page);
    assertSerializableFlagshipSurface(initial);

    expect(initial.scene.beat === "arrival" || initial.scene.beat === "packet-offered").toBe(true);
    expect(initial.delivery.outcome).toBe("unknown");

    await page.evaluate(() => window.__game!.input.choose("keep-sealed"));
    await page.evaluate(() => window.__game!.input.waitForStoryIdle());
    const afterChoice = await readSurface(page);

    await page.evaluate(() => window.__game!.input.choose("deliver-packet"));
    // #2085 fix: `deliverPacket()` (aftersign/main.js) sets
    // `scene.beat = 'packet-delivered'` SYNCHRONOUSLY and then
    // schedules a ~1180ms setTimeout that promotes the beat to
    // `io-return-recognition`. If we `waitForStoryIdle()` BEFORE
    // reading the surface, the idle wait can straddle that timer
    // and `afterDeliver.scene.beat` reads `io-return-recognition`
    // instead of `packet-delivered` — the exact flake #2075's
    // WebGL run reported ("expected packet-delivered, got
    // io-return-recognition"). Capture the SYNCHRONOUS
    // post-condition BEFORE draining idle so
    // `assertStoryBeatTransition` pins the beat the choice just
    // produced; drain idle AFTER the assertion for the subsequent
    // reads below.
    const afterDeliver = await readSurface(page);
    assertStoryBeatTransition(afterChoice, afterDeliver, "packet-delivered", "io_intro_seen");
    await page.evaluate(() => window.__game!.input.waitForStoryIdle());
    expect(afterDeliver.delivery.outcome).toBe("sealed");
    expect(afterDeliver.npcs.io.trustPosture).toBe("trusted-seal");

    if (breakMode === "wrong-io-line") {
      // This branch intentionally only documents mode ownership.
    }
  });

  // #1180 M-ORRA-E1: Io non-regression against `orra-io-contamination`
  // on the served page. Promotes the third #863 red mode from the jsdom
  // harness (orraIndependentRecognition.integration.test.ts) onto the
  // deployed surface, feeding done-gate #1173.
  //
  // The isolation guarantee: after the player performs light-vigil OR
  // spare-vigil, reloads, and returns to Io, Io's returning-session
  // line must still be the CORRECT one for the durable packet outcome
  // — Orra memory presence must not perturb it. The exact code path
  // being guarded is `lineForBeat`'s io-return-recognition branch in
  // aftersign/main.js: it reads `state.npcs.io.memory` and never
  // `state.npcs.orra.memory` under normal breakMode="".
  //
  // Red polarity (`orra-io-contamination`) inverts Io's `speakAsSealed`
  // iff Io's line branch has read Orra memory presence — the exact
  // contamination the isolation invariant forbids — so the same
  // assertions below turn RED. That proves the served-page e2e will
  // catch a real regression, not just a hypothetical one.
  test("M-ORRA-E1 Io non-regression: vigil action does not perturb Io's returning-session line", async ({ page }) => {
    test.setTimeout(COLD_START_MS);
    watchPageErrors(page, "orra-io-contamination");
    const breakMode = currentBreakMode();

    // Inject the breakMode into the served page via window hook AND
    // URL query — mirrors the pattern in orra-served-recognition.spec.ts.
    // aftersign/main.js reads `window.__FLAGSHIP_BREAK_MODE ||
    // params.get("breakMode")` at boot, so both channels are covered
    // (init-script survives a first goto; the URL query survives any
    // forceReload({ clearLocalState: true }) that clears in-page state).
    if (breakMode) {
      await page.addInitScript((mode: string) => {
        (window as unknown as { __FLAGSHIP_BREAK_MODE?: string }).__FLAGSHIP_BREAK_MODE = mode;
      }, breakMode);
    }

    for (const outcome of ["sealed", "opened"] as const) {
      for (const vigil of ["light-vigil", "spare-vigil"] as const) {
        await test.step(`Io line stable for outcome=${outcome} + vigil=${vigil}`, async () => {
          const slot = `flagship-orra-io-${outcome}-${vigil}-${Date.now()}`;
          const breakQuery = breakMode ? `&breakMode=${encodeURIComponent(breakMode)}` : "";
          await page.goto(`/aftersign/?slot=${slot}${breakQuery}`, { waitUntil: "load" });
          await readSurface(page);

          // Session A: complete the packet beat + perform the vigil action.
          // `light-vigil`/`spare-vigil` are the direct choice ids the
          // orra runtime lane recognizes (aftersign/src/orraRuntimeLane.ts
          // ORRA_CHOICE_TO_ACTION); they mint the Orra recognition memory
          // fact in state.npcs.orra.memory. Any DOM-only "meet-orra"
          // affordance is not required to reach that mint.
          await completePacketBeat(page, outcome, null);
          await chooseAndWait(page, vigil);

          // Prove Orra memory actually landed — otherwise the
          // contamination hook has nothing to trip on and the RED
          // polarity would be a false green.
          const afterVigil = await readSurface(page);
          const orraMemory = (afterVigil.npcs as unknown as {
            orra?: { memory?: unknown[] };
          }).orra?.memory ?? [];
          expect(
            Array.isArray(orraMemory) && orraMemory.length > 0,
            `[outcome=${outcome} vigil=${vigil}] expected state.npcs.orra.memory to be non-empty after ${vigil}; got ${JSON.stringify(orraMemory)}`,
          ).toBe(true);

          // Session B: durable-save + clearLocalState reload + return-to-io.
          // Same durability path the other tests in this file exercise.
          await persistAndClearReload(page);
          await chooseAndWait(page, "return-to-io");

          const returning = await readSurface(page);
          assertSerializableFlagshipSurface(returning);

          // The isolation assertion — Io's returning-session line +
          // memory-refs must match the DURABLE packet outcome, not
          // any Orra state. If `orra-io-contamination` is wired
          // correctly, this throws under that mode and stays green
          // by default.
          const assertIoStable = () => {
            expect(
              returning.scene.beat,
              `[outcome=${outcome} vigil=${vigil}] expected scene.beat to advance to io-return-recognition; got '${returning.scene.beat}'`,
            ).toBe("io-return-recognition");
            assertNpcReferencesPriorMemory(returning, outcome);
            expect(
              IO_RETURN_LINES[outcome],
              `[outcome=${outcome} vigil=${vigil}] expected Io's lastLine to be a canonical recognition line for the DURABLE outcome; got: ${returning.npcs.io.lastLine}`,
            ).toContain(returning.npcs.io.lastLine);
            expect(
              returning.npcs.io.lastLineMemoryRefs,
              `[outcome=${outcome} vigil=${vigil}] expected lastLineMemoryRefs to cite '${IO_RETURN_MEMORY_ID[outcome]}' (the DURABLE packet outcome id); got: [${returning.npcs.io.lastLineMemoryRefs.join(", ")}]`,
            ).toContain(IO_RETURN_MEMORY_ID[outcome]);
          };

          if (breakMode === "orra-io-contamination") {
            let didThrow = false;
            try {
              assertIoStable();
            } catch {
              didThrow = true;
            }
            expect(
              didThrow,
              `FLAGSHIP_BREAK_MODE=orra-io-contamination must make Io's returning-session assertion fail for outcome=${outcome} vigil=${vigil}; it did not — the break-mode wiring in aftersign/main.js lineForBeat is not tripping.`,
            ).toBe(true);
            return;
          }

          if (breakMode === "drop-memory" || breakMode === "wrong-io-line") {
            // The other Io-line red modes still take precedence — their
            // owner tests already assert them, so here we just confirm
            // they still turn RED under this flow (no free green).
            let didThrow = false;
            try {
              assertIoStable();
            } catch {
              didThrow = true;
            }
            expect(
              didThrow,
              `FLAGSHIP_BREAK_MODE=${breakMode} must make Io's returning-session assertion fail; it did not.`,
            ).toBe(true);
            return;
          }

          // Default lane (breakMode === null): Io's line is unperturbed
          // by Orra memory presence — the isolation invariant holds.
          assertIoStable();
        });
      }
    }
  });
});
