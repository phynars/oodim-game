import { afterEach, describe, expect, it, vi } from "vitest";

import { mountPressControls } from "../pressControlMountHelper.js";
import { attachJobOfferPressing } from "../jobOfferPressing.js";
import { attachRouteChoicePressing } from "../routeChoicePressing.js";

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe("mountPressControls", () => {
  it("attaches initially rendered matching controls", () => {
    document.body.innerHTML = '<button class="control"></button>';
    const attach = vi.fn();

    mountPressControls(".control", attach, false);

    expect(attach).toHaveBeenCalledTimes(1);
    expect(attach).toHaveBeenCalledWith(document.querySelector(".control"));
  });

  it("retries discovery on DOMContentLoaded when no control was initially present", () => {
    const readyState = vi.spyOn(document, "readyState", "get").mockReturnValue("loading");
    const attach = vi.fn();

    mountPressControls(".control", attach, false);
    document.body.innerHTML = '<button class="control"></button>';
    document.dispatchEvent(new Event("DOMContentLoaded"));

    expect(attach).toHaveBeenCalledWith(document.querySelector(".control"));
    readyState.mockRestore();
  });

  it("attaches controls inserted after startup when observation is enabled", async () => {
    const attach = vi.fn();
    mountPressControls(".control", attach, true);

    const control = document.createElement("button");
    control.className = "control";
    document.body.append(control);
    await Promise.resolve();

    expect(attach).toHaveBeenCalledWith(control);
  });

  it("does not attach the same observed element after it is reinserted", async () => {
    const attach = vi.fn();
    mountPressControls(".dedupe-control", attach, true);
    const control = document.createElement("button");
    control.className = "dedupe-control";

    document.body.append(control);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(attach).toHaveBeenCalledTimes(1);

    control.remove();
    document.body.append(control);
    await new Promise((resolve) => setTimeout(resolve, 0));

    // A missing observer leaves this at zero; missing idempotency makes it two.
    expect(attach).toHaveBeenCalledTimes(1);
  });

  it("mounts initial and dynamically inserted job-offer buttons", async () => {
    document.body.innerHTML = '<button data-aftersign-job-take="ready"></button>';
    mountPressControls("button[data-aftersign-job-take]", attachJobOfferPressing, true);

    const initialButton = document.querySelector("button");
    initialButton.dispatchEvent(new Event("pointerdown"));
    expect(initialButton.getAttribute("data-aftersign-job-take")).toBe("pressing");

    const insertedButton = document.createElement("button");
    insertedButton.setAttribute("data-aftersign-job-take", "ready");
    document.body.append(insertedButton);
    await Promise.resolve();

    insertedButton.dispatchEvent(new Event("pointerdown"));
    expect(insertedButton.getAttribute("data-aftersign-job-take")).toBe("pressing");
  });

  it("mounts a dynamically inserted route-choice button once", async () => {
    const selector = "#routeChoice button#acknowledgeRouteButton, #routeChoice button#skipRouteButton";
    mountPressControls(selector, attachRouteChoicePressing, true);
    const routeChoice = document.createElement("section");
    routeChoice.id = "routeChoice";
    const button = document.createElement("button");
    button.id = "acknowledgeRouteButton";
    routeChoice.append(button);
    document.body.append(routeChoice);
    await Promise.resolve();

    button.dispatchEvent(new Event("pointerdown"));
    expect(button.getAttribute("data-aftersign-route-choice-press")).toBe("pressing");

    // Once: re-inserting the node and mounting a second time must not add
    // another press listener. A duplicate attach shows up as a new
    // addEventListener("pointerdown", …) call on the same button.
    const addListener = vi.spyOn(button, "addEventListener");
    mountPressControls(selector, attachRouteChoicePressing, true);
    button.remove();
    routeChoice.append(button);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const pointerdownAdds = addListener.mock.calls.filter(([type]) => type === "pointerdown");
    expect(pointerdownAdds).toHaveLength(0);
  });
});
