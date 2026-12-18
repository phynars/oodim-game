import { describe, expect, it, vi } from "vitest";
import { createEpisodeOrchestrator } from "../../../../aftersign/orchestrators/episode-orchestrator.js";
import { createDialogueScrollOrchestrator } from "../../../../aftersign/orchestrators/dialogue-scroll-orchestrator.js";

// #3541 / PR #3548 F2: behavior pins for the two orchestrators extracted from
// aftersign/main.js. These exercise the moved bodies with injected deps, so a
// gutted body or broken dependency wiring fails here, not just a missing name.

const makeEpisode = (overrides: Record<string, unknown> = {}) => {
  const calls: string[] = [];
  const state = {
    story: { doorChoice: null as string | null, episodeTwoNightPost: false, nikoShortcutAnswer: "yes", maudBellArchiveEndingId: "e1", maudBellArchiveDoorOpen: false },
    scene: { beat: "act-one-ending" },
  };
  const deps = {
    state,
    markStateDirty: vi.fn(() => calls.push("dirty")),
    persistAuthoritative: vi.fn(async () => {
      calls.push(`persist:${state.scene.beat}`);
      return true;
    }),
    renderText: vi.fn(() => calls.push("render")),
    publishState: vi.fn(() => calls.push("publish")),
    actTwoOpeningBeats: { yes: "act-two-opening" } as Record<string, string>,
    document,
    packetButton: null as unknown,
    routeChoice: null as unknown,
    ...overrides,
  };
  return { orch: createEpisodeOrchestrator(deps), deps, state, calls };
};

describe("createEpisodeOrchestrator", () => {
  it("beginEpisodeTwo never synthesizes a door choice", async () => {
    const { orch, deps, state } = makeEpisode();
    await orch.beginEpisodeTwo();
    expect(state.story.episodeTwoNightPost).toBe(false);
    expect(deps.persistAuthoritative).not.toHaveBeenCalled();
  });

  it("beginEpisodeTwo persists the Night Post before rendering", async () => {
    const { orch, state, calls } = makeEpisode();
    state.story.doorChoice = "keep-official-record";
    await orch.beginEpisodeTwo();
    expect(state.story.episodeTwoNightPost).toBe(true);
    expect(calls).toEqual(["dirty", "persist:act-one-ending", "render", "publish"]);
  });

  it("advanceToActTwoOpening captures the opening beat in the save, applies it only after persist (#3488 AC-1)", async () => {
    const { orch, state, calls } = makeEpisode();
    await orch.advanceToActTwoOpening();
    expect(calls[0]).toBe("persist:act-two-opening");
    expect(state.scene.beat).toBe("act-two-opening");
    expect(calls.slice(1)).toEqual(["dirty", "render", "publish"]);
  });

  it("advanceToActTwoOpening stays on the Act I card when the save fails", async () => {
    let resolveSave!: (ok: boolean) => void;
    const { orch, state } = makeEpisode({
      persistAuthoritative: vi.fn(() => new Promise<boolean>((r) => (resolveSave = r))),
    });
    const pending = orch.advanceToActTwoOpening();
    expect(state.scene.beat).toBe("act-one-ending");
    resolveSave(false);
    await pending;
    expect(state.scene.beat).toBe("act-one-ending");
  });

  it("maud/orra ending-card currency checks read the rendered card", () => {
    document.body.innerHTML = `<div id="episodeOneEnding"><div data-ending-id="e1" data-unlit-door-open="false"></div></div>`;
    const { orch, state } = makeEpisode();
    expect(orch.maudEndingCardIsCurrent(document)).toBe(true);
    state.story.doorChoice = "keep-official-record";
    expect(orch.maudEndingCardIsCurrent(document)).toBe(false);
    expect(orch.orraEndingCardIsCurrent(document)).toBe(false);
    document.getElementById("episodeOneEnding")!.innerHTML += `<button id="replayEpisodeOne"></button>`;
    expect(orch.orraEndingCardIsCurrent(document)).toBe(true);
  });

  it("endingHideableControls returns injected handles plus the id-looked-up buttons", () => {
    document.body.innerHTML = `<button id="deliverButton"></button><button id="skipRouteButton"></button>`;
    const packetButton = document.createElement("button");
    const { orch } = makeEpisode({ packetButton });
    const ids = orch.endingHideableControls().map((el: HTMLElement) => el.id || "packet");
    expect(ids).toEqual(["packet", "deliverButton", "skipRouteButton"]);
  });
});

describe("createDialogueScrollOrchestrator", () => {
  const makeWindow = (scrollHeight: number) => {
    Object.defineProperty(document.documentElement, "scrollHeight", { configurable: true, value: scrollHeight });
    return { innerHeight: 844, scrollY: 0, scrollX: 0, scrollTo: vi.fn() };
  };

  it("syncMoreBelowCue flags any remainder past 1px (#3301)", () => {
    const win = makeWindow(844 + 12);
    const orch = createDialogueScrollOrchestrator({ document, window: win, getComputedStyle, ResizeObserver: undefined, requestAnimationFrame: () => 0, setTimeout });
    orch.syncMoreBelowCue();
    expect(document.documentElement.dataset.moreBelow).toBe("true");
    makeWindow(845);
    orch.syncMoreBelowCue();
    expect(document.documentElement.dataset.moreBelow).toBe("false");
  });

  it("scrollDialogueToNewestSection marks overflow and pins page scroll, re-pinning on each animation frame", () => {
    document.body.innerHTML = `<div class="hud"><div class="panel"><section id="s"><button>a</button></section></div></div>`;
    const win = makeWindow(2000);
    const frames: Array<() => void> = [];
    const orch = createDialogueScrollOrchestrator({
      document,
      window: win,
      getComputedStyle,
      ResizeObserver: undefined,
      requestAnimationFrame: (cb: () => void) => frames.push(cb),
      setTimeout,
    });
    const section = document.getElementById("s")!;
    orch.scrollDialogueToNewestSection(section, { alignStart: true });
    const panel = document.querySelector<HTMLElement>(".hud .panel")!;
    expect(panel.dataset.overflows).toBe("true");
    expect(win.scrollTo).toHaveBeenCalledTimes(1);
    frames.shift()!();
    frames.shift()!();
    expect(win.scrollTo).toHaveBeenCalledTimes(3);
  });

  it("topChromeBottom ignores hidden chrome", () => {
    document.body.innerHTML = `<button id="releaseNotesButton" hidden></button>`;
    const orch = createDialogueScrollOrchestrator({ document, window: makeWindow(844), getComputedStyle, ResizeObserver: undefined, requestAnimationFrame: () => 0, setTimeout });
    expect(orch.topChromeBottom()).toBe(0);
  });
});
