import { describe, expect, it } from "vitest";
import { aftersignRouteOutcomeLine } from "../../apps/web/src/aftersign/aftersignRouteOutcomeCopy.js";
import { aftersignDeliveryCompleteLine } from "../../apps/web/src/aftersign/aftersignDeliveryCompleteCopy.js";

const LIT_STAIR = "You chose the lit stair and kept to its light. It saw you home. The ledger marks you careful.";

describe("aftersignRouteOutcomeLine — #3349 stale first-route line on a second job", () => {
  it("does not credit a ledger delivery with the blue packet's lit stair", () => {
    expect(aftersignRouteOutcomeLine("safe", "take-the-lit-stair", "ledger")).toBeNull();
  });

  it.each(["ledger", "night-transfer", "signed-receipt"])(
    "returns null for the fork-less %s delivery on every route class",
    (deliveryId) => {
      expect(aftersignRouteOutcomeLine("safe", undefined, deliveryId)).toBeNull();
      expect(aftersignRouteOutcomeLine("fast", "take-the-shortcut", deliveryId)).toBeNull();
      expect(aftersignRouteOutcomeLine("fast", "carry-a-fragile-packet", deliveryId)).toBeNull();
    },
  );

  it("the ledger fallback names the ledger job, not the stair", () => {
    const line = aftersignRouteOutcomeLine("safe", undefined, "ledger") ?? aftersignDeliveryCompleteLine("ledger");
    expect(line).toContain("Ledger delivered");
    expect(line).not.toContain("lit stair");
  });

  it("keeps the blue packet and red tag route lines", () => {
    expect(aftersignRouteOutcomeLine("safe", undefined, "blue-packet")).toBe(LIT_STAIR);
    expect(aftersignRouteOutcomeLine("safe")).toBe(LIT_STAIR);
    expect(aftersignRouteOutcomeLine("safe", "take-the-long-way", "red-tag")).toContain("long way");
    expect(aftersignRouteOutcomeLine("fast", "take-the-shortcut", "red-tag")).toContain("quick side");
  });
});
