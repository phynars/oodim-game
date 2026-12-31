// Issue #3792 — a playtest reached Lives=0 and found no visible game-over
// message and no way back to the games list. The HUD rAF loop in
// `pacman/src/main.ts` now mirrors `status === "lost"` into a
// `data-visible` attribute on `#game-over-actions`, which reveals the
// "Game over" message plus Play again (window.reload) and Back to menu
// (navigate to "/") buttons.
//
// This vitest exercises the three contracts the issue's acceptance
// depends on:
//   1. When `window.__pac.status` becomes "lost", the "Game over" text
//      and both recovery buttons become visible via
//      data-visible="true".
//   2. Clicking Play again calls window.location.reload().
//   3. Clicking Back to menu navigates to "/" via
//      window.location.assign.
//
// The DOM is assembled programmatically (no HTML string parsing) to
// avoid reintroducing the CodeQL "bad HTML filtering regexp" /
// "incomplete sanitization" alerts an earlier revision of this test
// tripped. Nothing here consumes untrusted input — we only mount the
// three elements main.ts queries by id.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "./game/types";

type MainModule = Record<string, unknown>;

function mountGameOverDom(): {
  actions: HTMLDivElement;
  message: HTMLParagraphElement;
  playAgain: HTMLButtonElement;
  backToMenu: HTMLButtonElement;
} {
  // Mirror the three HUD cells main.ts expects before it attaches the
  // rAF tick — without them the HUD branch short-circuits.
  const hud = document.createElement("div");
  for (const name of ["score", "lives", "level"]) {
    const span = document.createElement("span");
    span.setAttribute("data-hud", name);
    hud.appendChild(span);
  }
  document.body.appendChild(hud);

  // The canvas main.ts requires before Engine construction.
  const canvas = document.createElement("canvas");
  canvas.id = "game";
  canvas.width = 448;
  canvas.height = 496;
  document.body.appendChild(canvas);

  const actions = document.createElement("div");
  actions.id = "game-over-actions";
  actions.dataset.visible = "false";

  const message = document.createElement("p");
  message.id = "game-over-message";
  message.setAttribute("role", "status");
  message.textContent = "Game over";
  actions.appendChild(message);

  const playAgain = document.createElement("button");
  playAgain.id = "play-again";
  playAgain.type = "button";
  playAgain.textContent = "Play again";
  actions.appendChild(playAgain);

  const backToMenu = document.createElement("button");
  backToMenu.id = "back-to-menu";
  backToMenu.type = "button";
  backToMenu.textContent = "Back to menu";
  actions.appendChild(backToMenu);

  document.body.appendChild(actions);

  return { actions, message, playAgain, backToMenu };
}

async function importMainWithStubbedEngine(): Promise<MainModule> {
  // Keep the engine from touching the real canvas 2d context (jsdom
  // doesn't implement it) — a no-op start() is sufficient for this
  // test, which only exercises the HUD mirror.
  vi.doMock("./game/engine", () => ({
    Engine: class {
      constructor(_canvas: HTMLCanvasElement) {}
      start() {}
    },
  }));
  return (await import("./main")) as MainModule;
}

async function flushFrame(): Promise<void> {
  // One rAF turn at ~60Hz — long enough for jsdom's requestAnimationFrame
  // (16ms default) to fire the tick.
  await new Promise((resolve) => setTimeout(resolve, 32));
}

describe("pacman game-over actions (#3792)", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    vi.resetModules();
    delete (window as { __pac?: GameState }).__pac;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  it("reveals the Game over message + buttons once status becomes lost", async () => {
    const { actions, message } = mountGameOverDom();
    await importMainWithStubbedEngine();

    (window as { __pac?: Partial<GameState> }).__pac = {
      status: "lost",
      score: 140,
      lives: 0,
    } as Partial<GameState> as GameState;

    await flushFrame();

    expect(actions.dataset.visible).toBe("true");
    expect(message.textContent).toBe("Game over");
    expect(document.getElementById("play-again")?.textContent).toBe(
      "Play again",
    );
    expect(document.getElementById("back-to-menu")?.textContent).toBe(
      "Back to menu",
    );
  });

  it("Play again reloads the current page", async () => {
    const { playAgain } = mountGameOverDom();
    await importMainWithStubbedEngine();

    const reload = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, reload, assign: vi.fn() },
    });

    playAgain.click();

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("Back to menu navigates to /", async () => {
    const { backToMenu } = mountGameOverDom();
    await importMainWithStubbedEngine();

    const assign = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, reload: vi.fn(), assign },
    });

    backToMenu.click();

    expect(assign).toHaveBeenCalledWith("/");
  });
});
