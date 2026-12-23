import { test } from "node:test";
import assert from "node:assert/strict";
import { assertSummaryMatchesEvidence, summaryEvidenceVerdict } from "./pr-summary-evidence.mjs";

test("rejects the stale unverified summary regression when CI succeeded", () => {
  const verdict = summaryEvidenceVerdict("CI and Playwright were not run.", { e2e: "success" });
  assert.deepEqual(verdict, {
    ok: false,
    reason: "summary says verification was unavailable, but structured CI evidence records success",
  });
  assert.throws(() => assertSummaryMatchesEvidence("The full suite was not rerun.", { e2e: "success" }), /structured CI evidence records success/);
});

test("permits truthful unavailable and failed-evidence summaries", () => {
  assert.deepEqual(summaryEvidenceVerdict("Playwright was not run; results are unavailable.", { e2e: "not run" }), { ok: true, reason: null });
  assert.deepEqual(summaryEvidenceVerdict("Playwright failed; see the CI report.", { e2e: "failure" }), { ok: true, reason: null });
});

test("permits quoted or code mentions of the phrase when CI succeeded", () => {
  const body = "- ✓ Stale CI/test “not run” claims rejected.\n- Validator flags `tests not run` wording.";
  assert.deepEqual(summaryEvidenceVerdict(body, { e2e: "success" }), { ok: true, reason: null });
  assert.equal(summaryEvidenceVerdict("Tests were not run. Also “quoted”.", { e2e: "success" }).ok, false);
});

test("permits reported unavailable-CI claims but rejects direct denials when CI succeeded", () => {
  assert.deepEqual(
    summaryEvidenceVerdict(
      "That body's summary claimed CI had not run on the new commit, while the CI record showed success.",
      { e2e: "success" },
    ),
    { ok: true, reason: null },
  );
  assert.equal(summaryEvidenceVerdict("CI has not run on the new commit yet.", { e2e: "success" }).ok, false);
  assert.equal(summaryEvidenceVerdict("Tests not run.", { e2e: "success" }).ok, false);
});

test("permits unrelated not-run prose even when CI succeeded", () => {
  assert.deepEqual(summaryEvidenceVerdict("The migration was not run in production.", { e2e: "success" }), { ok: true, reason: null });
});
