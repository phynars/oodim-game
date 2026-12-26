import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mountPressControls } from "../pressControlMountHelper.js";

// Every MutationObserver created during a test (by the helper or by a module
// imported fresh via vi.resetModules) is disconnected afterwards, so an
// observer from one test's module instance can never attach a second
// envelope in a later test.
const NativeMutationObserver = globalThis.MutationObserver;
let liveObservers = [];

beforeEach(() => {
  liveObservers = [];
  globalThis.MutationObserver = class TrackedMutationObserver extends NativeMutationObserver {
    constructor(callback) {
      super(callback);
      liveObservers.push(this);
    }
  };
});

afterEach(() => {
  liveObservers.forEach((observer) => observer.disconnect());
  globalThis.MutationObserver = NativeMutationObserver;
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.resetModules();
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("mountPressControls", () => {
  it("attaches initially rendered matching controls", () => {
    document.body.innerHTML = '<button class="control"></button>';
    const attach = vi.fn();

    mountPressControls(".control", attach, false);

    expect(attach).toHaveBeenCalledTimes(1);
    expect(attach).toHaveBeenCalledWith(document.querySelector(".control"));
  });

  it("does not attach the same observed element after it is reinserted", async () => {
    const attach = vi.fn();
    mountPressControls(".dedupe-control", attach, true);
    const control = document.createElement("button");
    control.className = "dedupe-control";

    document.body.append(control);
    await flush();
    expect(attach).toHaveBeenCalledTimes(1);

    control.remove();
    document.body.append(control);
    await flush();

    // A missing observer leaves this at zero; missing idempotency makes it two.
    expect(attach).toHaveBeenCalledTimes(1);
  });
});

// The three real consumers, imported for their side-effect mount call.
const MODULES = [
  {
    name: "job offer",
    path: "../jobOfferPressing.js",
    exportName: "attachJobOfferPressing",
    selector: "button[data-aftersign-job-take]",
    attribute: "data-aftersign-job-take",
    observer: true,
    build() {
      const button = document.createElement("button");
      button.setAttribute("data-aftersign-job-take", "ready");
      return { node: button, button };
    },
  },
  {
    name: "route choice",
    path: "../routeChoicePressing.js",
    exportName: "attachRouteChoicePressing",
    selector: "#routeChoice button#acknowledgeRouteButton, #routeChoice button#skipRouteButton",
    attribute: "data-aftersign-route-choice-press",
    observer: true,
    build() {
      const section = document.createElement("section");
      section.id = "routeChoice";
      const button = document.createElement("button");
      button.id = "acknowledgeRouteButton";
      section.append(button);
      return { node: section, button };
    },
  },
  {
    name: "packet offer",
    path: "../packetOfferPressing.js",
    exportName: "attachPacketOfferPressing",
    selector: "#packetButton",
    attribute: "data-aftersign-packet-press",
    observer: false,
    build() {
      const button = document.createElement("button");
      button.id = "packetButton";
      return { node: button, button };
    },
  },
];

// Installed BEFORE the module is imported, so the module's very first attach
// is counted. A module that registers two pointerdown listeners on its first
// attach fails here, regardless of any later dedupe guard.
function spyListeners() {
  const spy = vi.spyOn(HTMLElement.prototype, "addEventListener");
  return (element, type = "pointerdown") =>
    spy.mock.calls.filter(([eventType], i) => eventType === type && spy.mock.contexts[i] === element)
      .length;
}

// Counts how many times one pointerdown arms the envelope (stamps "pressing").
function countArms(button, attribute) {
  const setAttribute = vi.spyOn(button, "setAttribute");
  button.dispatchEvent(new Event("pointerdown"));
  const arms = setAttribute.mock.calls.filter(
    ([name, value]) => name === attribute && value === "pressing",
  ).length;
  setAttribute.mockRestore();
  return arms;
}

describe.each(MODULES)("$name press-control mount", (config) => {
  it("attaches exactly one press envelope to an initially rendered button", async () => {
    const { node, button } = config.build();
    document.body.append(node);
    const listenersOn = spyListeners();

    const module = await import(config.path);

    expect(listenersOn(button)).toBe(1);

    // Neither a second helper mount nor a direct attach adds an envelope.
    mountPressControls(config.selector, module[config.exportName], config.observer);
    module[config.exportName](button);
    node.remove();
    document.body.append(node);
    await flush();

    expect(listenersOn(button)).toBe(1);
    expect(countArms(button, config.attribute)).toBe(1);
    expect(button.getAttribute(config.attribute)).toBe("pressing");
  });

  it("retries discovery on DOMContentLoaded when the DOM is initially empty", async () => {
    vi.spyOn(document, "readyState", "get").mockReturnValue("loading");
    const listenersOn = spyListeners();

    await import(config.path);

    const { node, button } = config.build();
    document.body.append(node);
    // Checked synchronously, before any observer callback can run, so only
    // the DOMContentLoaded retry can account for the attach.
    expect(listenersOn(button)).toBe(0);
    document.dispatchEvent(new Event("DOMContentLoaded"));
    expect(listenersOn(button)).toBe(1);

    // The observer (job/route) then sees the same insertion; still one.
    await flush();
    expect(listenersOn(button)).toBe(1);
    expect(countArms(button, config.attribute)).toBe(1);
  });

  it(
    config.observer
      ? "attaches exactly one envelope to a dynamically inserted button"
      : "does not attach to a dynamically inserted button (static mount only)",
    async () => {
      const listenersOn = spyListeners();
      await import(config.path);

      const { node, button } = config.build();
      document.body.append(node);
      await flush();
      node.remove();
      document.body.append(node);
      await flush();

      const expected = config.observer ? 1 : 0;
      expect(listenersOn(button)).toBe(expected);
      expect(countArms(button, config.attribute)).toBe(expected);
    },
  );
});
