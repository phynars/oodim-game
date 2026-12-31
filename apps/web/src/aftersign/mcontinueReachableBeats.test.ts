import { describe, expect, it } from "vitest";
import {
  MCONTINUE_BEATS,
  MCONTINUE_SCENE_ID,
  mcontinueNextBeat,
  sceneIdForMcontinueBeat,
} from "../../../../aftersign/src/mcontinueRoutingContract.js";

describe("M-CONTINUE routing contract", () => {
  it("maps all continuation beats to the served Io return scene", () => {
    for (const beat of Object.values(MCONTINUE_BEATS)) {
      expect(sceneIdForMcontinueBeat(beat)).toBe(MCONTINUE_SCENE_ID);
    }
    expect(sceneIdForMcontinueBeat("packet-choice")).toBeNull();
  });

  it("permits recognition → return-tone → next-job, never recognition → next-job", () => {
    expect(mcontinueNextBeat(MCONTINUE_BEATS.RECOGNITION)).toBe(MCONTINUE_BEATS.RETURN_TONE);
    expect(mcontinueNextBeat(MCONTINUE_BEATS.RETURN_TONE)).toBe(MCONTINUE_BEATS.NEXT_JOB);
    expect(mcontinueNextBeat(MCONTINUE_BEATS.RECOGNITION)).not.toBe(MCONTINUE_BEATS.NEXT_JOB);
  });
});
