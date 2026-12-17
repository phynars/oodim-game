// #3524 / PR #3525 review F1 — the served renderer must resolve the
// accepted-job acknowledgement through `servedIoDialogue`, not the
// `ioLoopCopy.js` table directly. The adapter delegates to that table, so
// played specs see identical text either way; this test swaps the adapter
// for a sentinel and fails if the renderer bypasses it.

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../aftersign/src/ioServedDialogue.js", () => {
  const jobAcceptedAcknowledgement = (jobId: unknown) =>
    `adapter-sentinel:${String(jobId)}`;
  return {
    jobAcceptedAcknowledgement,
    servedIoDialogue: Object.freeze({ jobAcceptedAcknowledgement }),
  };
});

import {
  JOB_TAKE_ACK_LINE_DATA_ATTR,
  JOB_TAKE_ACK_LINE_ID,
  renderJobAcceptedAcknowledgement,
} from "./aftersignJobAcceptedRender.ts";
import { AFTERSIGN_JOB_ACCEPTED_JOB_IDS } from "../../../../aftersign/src/ioLoopCopy.js";

describe("aftersignJobAcceptedRender resolves copy through servedIoDialogue", () => {
  beforeEach(() => {
    document.body.innerHTML = `<main><p id="line">beat line</p></main>`;
  });

  it("stamps the adapter's acknowledgement for every authored job ID", () => {
    for (const jobId of AFTERSIGN_JOB_ACCEPTED_JOB_IDS) {
      renderJobAcceptedAcknowledgement(document, jobId);
      const ack = document.getElementById(JOB_TAKE_ACK_LINE_ID);
      expect(ack?.textContent).toBe(`adapter-sentinel:${jobId}`);
      expect(ack?.getAttribute(JOB_TAKE_ACK_LINE_DATA_ATTR)).toBe(jobId);
      expect(document.getElementById("line")?.textContent).toBe("beat line");
    }
  });
});
