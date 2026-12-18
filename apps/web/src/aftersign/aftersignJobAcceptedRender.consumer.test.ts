// Consumer test — mounts a fragment matching the served
// `aftersign/index.html` shape (a `#line` paragraph inside a
// dialogue container), then exercises the acceptance writer against
// it and asserts the sibling paragraph lands with the exact canonical
// copy from `aftersign/src/ioLoopCopy.js`.
//
// Why this exists: PR #1884's first draft asserted the acceptance
// line against `#line` (owned by the beat dialogue table — see
// `io-phone-ready-look-sound-contract.spec.ts`). Mara's REQUEST_CHANGES
// cited AI007 (spec asserting behavior no production code produces).
// This bundle plus `aftersign/main.js`'s `packet-offered` render path
// and the retargeted tap-driven e2e
// (`aftersign/e2e/aftersign-job-take-feel.playtest.spec.ts`) close
// the wire-in. Same shape as PR #1874's
// `ioSecondPacketPointerRender.consumer.test.ts` — a sibling
// paragraph next to `#line`, never an overwrite.

import { describe, expect, it, beforeEach } from "vitest";

import {
  JOB_TAKE_ACK_LINE_DATA_ATTR,
  JOB_TAKE_ACK_LINE_ID,
  renderJobAcceptedAcknowledgement,
} from "./aftersignJobAcceptedRender.ts";
import {
  AFTERSIGN_JOB_ACCEPTED_COPY,
  AFTERSIGN_JOB_ACCEPTED_JOB_IDS,
  aftersignJobAcceptedCopyIsComplete,
  aftersignJobAcceptedLine,
} from "../../../../aftersign/src/ioLoopCopy.js";
import {
  AFTERSIGN_JOB_IDS,
  hasExactAftersignJobKeys,
} from "../../../../aftersign/src/jobRegistry.js";
import { mloopJobCopyIsComplete } from "../../../../aftersign/mloop-copy.js";
import {
  COMPLETED_JOB_IDS,
  DEBT_HELD_JOB_IDS,
  FAILED_JOB_IDS,
  GUARDED_JOB_IDS,
  SAFE_DEFAULT_JOB_ID,
  TRUSTED_COURIER_JOB_IDS,
} from "../../../../packages/aftersign/src/computeOfferedJobs";

function mountLineFixture(): void {
  document.body.innerHTML = `
    <main>
      <p id="speaker"></p>
      <p id="line">Keep it sealed if you want the city to trust you.</p>
      <div id="afterLine"></div>
    </main>
  `;
}

describe("aftersignJobAcceptedRender served consumer", () => {
  beforeEach(() => {
    mountLineFixture();
  });

  it("registers exactly the job IDs computeOfferedJobs can offer the player", () => {
    const offerableJobIds = [
      SAFE_DEFAULT_JOB_ID,
      ...TRUSTED_COURIER_JOB_IDS,
      ...COMPLETED_JOB_IDS,
      ...GUARDED_JOB_IDS,
      ...FAILED_JOB_IDS,
      ...DEBT_HELD_JOB_IDS,
    ];
    expect(new Set(offerableJobIds).size).toBe(offerableJobIds.length);
    expect([...AFTERSIGN_JOB_IDS].sort()).toEqual([...offerableJobIds].sort());
  });

  it("keeps acknowledgement and accessible-action tables complete for the canonical registry", () => {
    expect(aftersignJobAcceptedCopyIsComplete).toBe(true);
    expect(mloopJobCopyIsComplete).toBe(true);
    expect(AFTERSIGN_JOB_ACCEPTED_JOB_IDS).toEqual(AFTERSIGN_JOB_IDS);
    expect(
      hasExactAftersignJobKeys({
        "job-safe-delivery": {},
        "job-sealed-return": {},
        "job-private-ledger": {},
        "job-night-transfer": {},
        "job-signed-receipt": {},
        "job-low-risk-errand": {},
        "job-redemption-route": {},
      }),
    ).toBe(false);
    expect(
      hasExactAftersignJobKeys(
        Object.fromEntries(AFTERSIGN_JOB_IDS.map((jobId) => [jobId, {}])),
      ),
    ).toBe(true);
    expect(
      hasExactAftersignJobKeys({
        ...Object.fromEntries(AFTERSIGN_JOB_IDS.map((jobId) => [jobId, {}])),
        "job-orphaned": {},
      }),
    ).toBe(false);
  });

  it("resolves every canonical authored job ID to its non-default acknowledgement", () => {
    expect([...AFTERSIGN_JOB_ACCEPTED_JOB_IDS].sort()).toEqual([
      "job-low-risk-errand",
      "job-night-transfer",
      "job-private-ledger",
      "job-redemption-route",
      "job-safe-delivery",
      "job-sealed-return",
      "job-signed-receipt",
      "job-wax-debt-repair",
    ]);
    for (const jobId of AFTERSIGN_JOB_ACCEPTED_JOB_IDS) {
      expect(
        (AFTERSIGN_JOB_ACCEPTED_COPY as Readonly<Record<string, string>>)[jobId],
      ).toBe(aftersignJobAcceptedLine(jobId));
      expect(aftersignJobAcceptedLine(jobId)).not.toBe(
        aftersignJobAcceptedLine("job-not-authored"),
      );
    }
  });

  it("keeps the generic fallback for unknown and non-string job IDs", () => {
    const fallback = aftersignJobAcceptedLine("job-not-authored");
    expect(aftersignJobAcceptedLine(undefined)).toBe(fallback);
    expect(aftersignJobAcceptedLine(42)).toBe(fallback);
  });

  it("inserts a sibling paragraph directly after #line with the safe-delivery ack copy", () => {
    const line = aftersignJobAcceptedLine("job-safe-delivery");
    const el = renderJobAcceptedAcknowledgement(document, "job-safe-delivery");

    expect(el).not.toBeNull();
    const ack = document.getElementById(JOB_TAKE_ACK_LINE_ID);
    expect(ack).not.toBeNull();
    expect(ack!.textContent).toBe(line);
    expect(ack!.getAttribute(JOB_TAKE_ACK_LINE_DATA_ATTR)).toBe(
      "job-safe-delivery",
    );
    // Sibling directly after #line — not inside it, not appended to body.
    const lineEl = document.getElementById("line");
    expect(lineEl!.nextElementSibling).toBe(ack);
  });

  it("resolves and stamps the night-transfer ack copy from the selected jobId", () => {
    const line = aftersignJobAcceptedLine("job-night-transfer");
    renderJobAcceptedAcknowledgement(document, "job-night-transfer");
    const ack = document.getElementById(JOB_TAKE_ACK_LINE_ID);
    expect(ack!.textContent).toBe(line);
    // Substring pin proves the night-transfer branch (not the default
    // fallback) resolved through `aftersignJobAcceptedLine()`; the
    // canonical copy lives in `aftersign/src/ioLoopCopy.js`.
    expect(ack!.textContent).toContain("Cross after the bell");
    expect(ack!.getAttribute(JOB_TAKE_ACK_LINE_DATA_ATTR)).toBe(
      "job-night-transfer",
    );
  });

  it("gives every selectable job a specific acknowledgement", () => {
    const fallback = aftersignJobAcceptedLine("job-not-authored");
    for (const jobId of [
      "job-sealed-return",
      "job-private-ledger",
      "job-wax-debt-repair",
    ]) {
      expect(aftersignJobAcceptedLine(jobId)).not.toBe(fallback);
    }
  });

  it("does NOT overwrite #line textContent (the beat dialogue table owns that)", () => {
    const beatLine = document.getElementById("line")!.textContent;
    const ackLine = aftersignJobAcceptedLine("job-safe-delivery");
    renderJobAcceptedAcknowledgement(document, "job-safe-delivery");
    // #line text is unchanged — the ack is a NEW paragraph, not an
    // overwrite. This preserves the contract-pinned invariant on
    // `state.npcs.io.lastLine` / `#line` textContent.
    expect(document.getElementById("line")!.textContent).toBe(beatLine);
    expect(document.getElementById(JOB_TAKE_ACK_LINE_ID)!.textContent).toBe(
      ackLine,
    );
  });

  it("reuses the same paragraph on a subsequent stamp (no duplicate elements)", () => {
    renderJobAcceptedAcknowledgement(document, "job-safe-delivery");
    renderJobAcceptedAcknowledgement(document, "job-sealed-return");
    const acks = document.querySelectorAll(`#${JOB_TAKE_ACK_LINE_ID}`);
    expect(acks.length).toBe(1);
    expect(acks[0]!.getAttribute(JOB_TAKE_ACK_LINE_DATA_ATTR)).toBe(
      "job-sealed-return",
    );
    expect(acks[0]!.textContent).toBe(
      aftersignJobAcceptedLine("job-sealed-return"),
    );
  });

  it("clears the transient ack without changing the primary dialogue", () => {
    const originalLine = document.getElementById("line")!.textContent;
    renderJobAcceptedAcknowledgement(document, "job-safe-delivery");
    expect(renderJobAcceptedAcknowledgement(document, null)).toBeNull();
    expect(document.getElementById(JOB_TAKE_ACK_LINE_ID)).toBeNull();
    expect(document.getElementById("line")!.textContent).toBe(originalLine);
    // A second clear on already-cleared state is a no-op.
    expect(renderJobAcceptedAcknowledgement(document, null)).toBeNull();
  });

  it("falls back to the default line for an unknown jobId without leaking template tokens", () => {
    const line = aftersignJobAcceptedLine("job-not-authored");
    renderJobAcceptedAcknowledgement(document, "job-not-authored");
    const ack = document.getElementById(JOB_TAKE_ACK_LINE_ID);
    expect(ack!.textContent).toBe(line);
    expect(ack!.textContent).not.toMatch(/\{|\}|undefined|null/);
  });

  it("does not mutate the DOM on an unchanged render frame", () => {
    renderJobAcceptedAcknowledgement(document, "job-safe-delivery");
    const observer = new MutationObserver(() => {});
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
    });
    renderJobAcceptedAcknowledgement(document, "job-safe-delivery");
    expect(observer.takeRecords()).toEqual([]);
    observer.disconnect();
  });

  // PR #1884 iterate — Mara Okonkwo's AI008 concern: the offer tap
  // advances the beat OUT of `packet-offered` (see
  // `aftersign/e2e/aftersign-job-offer-action-feel.playtest.spec.ts:81`).
  // The stamp writer must therefore be beat-agnostic — the caller in
  // `aftersign/main.js`'s `renderText()` gates on the `lastAction`
  // FORMAT (`/^mloop-[a-z0-9-]+:(job-[a-z0-9-]+)$/`), NOT on
  // `state.scene.beat === "packet-offered"`, so the ack survives the
  // beat advance the same tap triggers. This test pins the writer's
  // side of that contract: repeated stamps with the same jobId across
  // simulated beat frames leave the paragraph in place.
  it("persists the ack across simulated beat-advance frames (writer is beat-agnostic)", () => {
    const line = aftersignJobAcceptedLine("job-safe-delivery");
    // Frame 1: publish state after the tap — beat is still packet-offered.
    renderJobAcceptedAcknowledgement(document, "job-safe-delivery");
    expect(
      document.getElementById(JOB_TAKE_ACK_LINE_ID)!.textContent,
    ).toBe(line);
    // Frame 2: beat has advanced (e.g. `packet-choice`), lastAction is
    // still the same `mloop-*:job-safe-delivery` — caller should still
    // pass jobId; the ack MUST NOT vanish.
    renderJobAcceptedAcknowledgement(document, "job-safe-delivery");
    expect(document.getElementById(JOB_TAKE_ACK_LINE_ID)).not.toBeNull();
    expect(
      document.getElementById(JOB_TAKE_ACK_LINE_ID)!.textContent,
    ).toBe(line);
    // Frame 3: player commits a non-job-take action (e.g. a return-
    // tone choice) — caller passes null, ack tears down cleanly.
    renderJobAcceptedAcknowledgement(document, null);
    expect(document.getElementById(JOB_TAKE_ACK_LINE_ID)).toBeNull();
  });
});
