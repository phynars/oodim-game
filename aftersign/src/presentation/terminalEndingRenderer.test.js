import { afterEach, describe, expect, it, vi } from "vitest";
import { createTerminalEndingRenderer } from "./terminalEndingRenderer.js";

// #3190 / PR #3207 F1: once Maud's Bell Archive scene owns #episodeOneEnding,
// a render queued by the preceding Episode 1 card must not (re)append the
// "Carry the name to the Bell Archive" handoff beneath Maud's choices. This
// drives renderMaudBellArchiveEntry directly so the stale-render race is
// deterministic instead of depending on frame timing in a served spec.

const CARRY = '[data-orra-payback-action="carry-name-to-bell-archive"]';

function setup() {
  document.body.innerHTML = "";
  const host = document.createElement("div");
  host.id = "episodeOneEnding";
  const nameCase = document.createElement("p");
  nameCase.id = "saintOrraNameCase";
  document.body.append(host, nameCase);
  const state = {
    story: { endingId: "ending-kept-seal" },
    player: { redTagDeliveredToSaintOrra: true },
    npcs: { orra: { lastLine: "" } },
  };
  const choose = vi.fn();
  const renderer = createTerminalEndingRenderer({
    state,
    document,
    choose,
    setTextContentIfChanged: (node, text) => {
      if (node.textContent !== text) node.textContent = text;
    },
    endingHideableControls: () => [],
    routeChoice: document.createElement("div"),
    vigilChoice: null,
    offeredJobs: null,
    setOfferTrayVisibility: () => {},
  });
  return { host, renderer };
}

function mountBellArchive(host) {
  const scene = document.createElement("section");
  scene.setAttribute("data-scene-id", "bell-archive");
  host.replaceChildren(scene);
  return scene;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("renderMaudBellArchiveEntry", () => {
  it("offers the Bell Archive handoff on the Episode 1 ending card", () => {
    const { host, renderer } = setup();
    renderer.renderMaudBellArchiveEntry();
    expect(host.querySelectorAll(CARRY)).toHaveLength(1);
    renderer.renderMaudBellArchiveEntry();
    expect(host.querySelectorAll(CARRY)).toHaveLength(1);
  });

  it("does not append the handoff once the Bell Archive scene is open", () => {
    const { host, renderer } = setup();
    mountBellArchive(host);
    renderer.renderMaudBellArchiveEntry();
    expect(host.querySelector('[data-scene-id="bell-archive"]')).not.toBeNull();
    expect(host.querySelectorAll(CARRY)).toHaveLength(0);
  });

  it("removes a stale handoff a queued render left beside the Bell Archive", () => {
    const { host, renderer } = setup();
    mountBellArchive(host);
    const stale = document.createElement("button");
    stale.dataset.orraPaybackAction = "carry-name-to-bell-archive";
    host.append(stale);
    renderer.renderMaudBellArchiveEntry();
    expect(host.querySelectorAll(CARRY)).toHaveLength(0);
    expect(host.querySelector('[data-scene-id="bell-archive"]')).not.toBeNull();
  });
});
