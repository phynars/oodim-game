// Self-test for scripts/fail-to-pass.mjs (pure parts). Runs in the
// fail-to-pass CI job before the gate itself: `node --test scripts/fail-to-pass.test.mjs`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { classify, decide, exemptReason, isBugIssue, isFeatureIssue, isTddIssue, linkedIssues, nodeTestRegistered, verdict } from "./fail-to-pass.mjs";
import * as gate from "./fail-to-pass.mjs";

test("nodeTestRegistered: scripts run by `node --test` in CI or package.json are discovered", () => {
  const ci = "      - run: node --test scripts/served-reach.test.mjs\n          node --test scripts/pr-ci-evidence.test.mjs\n";
  const pkg = '"test:x": "node --test scripts/check-aftersign-location.test.mjs",';
  assert.equal(nodeTestRegistered("scripts/served-reach.test.mjs", [ci]), true);
  assert.equal(nodeTestRegistered("scripts/pr-ci-evidence.test.mjs", [ci]), true);
  assert.equal(nodeTestRegistered("scripts/check-aftersign-location.test.mjs", [pkg]), true);
  // Mentioned but not run by node --test → still undiscovered.
  assert.equal(nodeTestRegistered("scripts/orphan.test.mjs", ["# see scripts/orphan.test.mjs"]), false);
  // No prefix/substring matches.
  assert.equal(nodeTestRegistered("scripts/served-reach.test.m", [ci]), false);
  assert.equal(nodeTestRegistered("x.test.mjs", undefined), false);
});

test("linkedIssues: closing keywords only, deduped", () => {
  assert.deepEqual(linkedIssues("Closes #2116\nfixes #12, Resolves: #7. Refs #99"), [2116, 12, 7]);
  assert.deepEqual(linkedIssues("Refs #2124, Refs #2127 (not Closes)"), []);
  assert.deepEqual(linkedIssues(null), []);
});

test("exemptReason: needs a reason on its own line", () => {
  assert.equal(exemptReason("Fix.\nf2p-exempt: CSS-only z-index, no assertable surface"), "CSS-only z-index, no assertable surface");
  assert.equal(exemptReason("f2p-exempt:   "), null);
  assert.equal(exemptReason("no exemption here"), null);
});

test("classify: tests vs source; docs and workflows are neither", () => {
  const { tests, source } = classify([
    "aftersign/e2e/save.spec.ts",
    "apps/web/src/aftersign/offer.test.ts",
    "aftersign/src/main.js",
    "docs/plan/product-plan.md",
    "README.md",
    ".github/workflows/ci.yml",
    "apps/web/src/aftersign/vitest.config.ts",
    "aftersign/playwright.pure.config.ts",
    "aftersign/pure-runner.ts",
  ]);
  assert.deepEqual(tests, ["aftersign/e2e/save.spec.ts", "apps/web/src/aftersign/offer.test.ts"]);
  assert.deepEqual(source, ["aftersign/src/main.js"]);
});

test("decide: scope, exemption, no-test failure, test-only skip", () => {
  const t = ["a.test.ts"], s = ["a.ts"];
  assert.deepEqual(decide({ isBug: false, exempt: null, tests: [], source: s }), { result: "skipped:not_bug_fix", fail: false });
  assert.deepEqual(decide({ isBug: true, exempt: "css", tests: [], source: s }), { result: "skipped:exempt", fail: false });
  assert.deepEqual(decide({ isBug: true, exempt: null, tests: [], source: s }), { result: "no_test", fail: true });
  assert.deepEqual(decide({ isBug: true, exempt: null, tests: t, source: [] }), { result: "skipped:test_only", fail: false });
  assert.deepEqual(decide({ isBug: true, exempt: null, tests: [], source: [] }), { result: "skipped:test_only", fail: false });
  assert.deepEqual(decide({ isBug: true, exempt: null, tests: t, source: s }), { result: "run", fail: false });
});

test("decide: a test- or docs-only PR cannot close a feature issue (game #2886 closed #2879, 11-18)", () => {
  const t = ["aftersign/e2e/episode-one-ending-served.spec.ts"], s = ["aftersign/main.js"];
  assert.deepEqual(decide({ isBug: true, isFeature: true, exempt: null, tests: t, source: [] }), { result: "no_source", fail: true });
  assert.deepEqual(decide({ isBug: true, isFeature: true, exempt: null, tests: [], source: [] }), { result: "no_source", fail: true });
  // Still runs normally with code, and an approved exemption still applies.
  assert.deepEqual(decide({ isBug: true, isFeature: true, exempt: null, tests: t, source: s }), { result: "run", fail: false });
  assert.deepEqual(decide({ isBug: true, isFeature: true, exempt: "no-surface x", tests: t, source: [] }), { result: "skipped:exempt", fail: false });
  // A bug or fix can live in a spec: the skip stays.
  assert.deepEqual(decide({ isBug: true, isFeature: false, exempt: null, tests: t, source: [] }), { result: "skipped:test_only", fail: false });
});

test("isFeatureIssue: feature/enhancement/story titles and type:feature/enhancement labels; bugs and fixes are not", () => {
  assert.equal(isFeatureIssue({ title: 'feature: Episode 1 ends on an end screen that fits 390×844 and locks every story control except "Start fresh"', labels: ["agent-filed"] }), true);
  assert.equal(isFeatureIssue({ title: "Enhancement: phone tray spacing", labels: [] }), true);
  assert.equal(isFeatureIssue({ title: "story: ending card shows one archive line", labels: [] }), true);
  assert.equal(isFeatureIssue({ title: "untyped", labels: ["type:feature"] }), true);
  assert.equal(isFeatureIssue({ title: "fix: Io's line reads the wrong seal", labels: [] }), false);
  assert.equal(isFeatureIssue({ title: "bug: reload loses the beat", labels: ["type:bug"] }), false);
  assert.equal(isFeatureIssue({ title: "task: debug overlay cleanup", labels: [] }), false);
  assert.equal(isFeatureIssue({ title: "", labels: [] }), false);
});

test("verdict: reproduced / no_repro / load-error inconclusive / undiscovered", () => {
  assert.deepEqual(verdict([{ runner: "vitest", exit: 1, output: "AssertionError: expected 2 to be 3" }]), { result: "reproduced", fail: false });
  assert.deepEqual(verdict([{ runner: "vitest", exit: 0, output: "" }]), { result: "no_repro", fail: true });
  assert.deepEqual(verdict([{ runner: "vitest", exit: 1, output: "Error: Failed to load url ../src/newModule.ts" }]), { result: "inconclusive:load_error", fail: false });
  assert.deepEqual(
    verdict([{ runner: "vitest", exit: 1, output: "Cannot find module" }, { runner: "playwright:x", exit: 1, output: "expect(locator).toHaveText" }]),
    { result: "reproduced", fail: false },
  );
  assert.deepEqual(verdict([{ runner: "vitest", exit: 1, output: "No test files found, exiting with code 1" }]), { result: "inconclusive:load_error", fail: false });
  assert.deepEqual(verdict([{ runner: null, exit: null, output: "" }, { runner: "vitest", exit: 1, output: "assert" }]), { result: "undiscovered", fail: true });
});

test("base replay ordering runs added assertion specs first and stops only for a decisive reproduction", () => {
  assert.equal(typeof gate.orderBaseRuns, "function");
  assert.equal(typeof gate.shouldStopBaseRuns, "function");
  const plans = gate.orderBaseRuns([
    { file: "mechanical.spec.ts", added: false, touchesAssertion: false, runner: "playwright" },
    { file: "assertion.spec.ts", added: false, touchesAssertion: true, runner: "playwright" },
    { file: "added.spec.ts", added: true, touchesAssertion: false, runner: "playwright" },
  ]);
  assert.deepEqual(plans.map((p) => p.file), ["added.spec.ts", "assertion.spec.ts", "mechanical.spec.ts"]);
  assert.equal(gate.shouldStopBaseRuns(plans, [{ ...plans[0], exit: 1, output: "AssertionError" }]), true);
  assert.equal(gate.shouldStopBaseRuns(plans, [{ ...plans[0], exit: 1, output: "Cannot find module" }]), false);
  assert.equal(gate.shouldStopBaseRuns([{ ...plans[0], runner: null }, ...plans.slice(1)], [{ ...plans[1], exit: 1, output: "AssertionError" }]), false);
});

test("isBugIssue: a bug: title (engine facts live in its ledger since oodim labels PR B) or a type:bug label", () => {
  assert.equal(isBugIssue({ title: "bug: Io's recall line is missing on reload", labels: ["agent-filed"] }), true);
  assert.equal(isBugIssue({ title: "Bug: deploy RED", labels: [] }), true);
  assert.equal(isBugIssue({ title: "aftersign e2e RED on main @ ce7d0673", labels: ["agent-filed", "type:bug", "priority:P1"] }), true);
  assert.equal(isBugIssue({ title: "feature: Bell Archive ending", labels: ["agent-filed"] }), false);
  assert.equal(isBugIssue({ title: "task: debug overlay cleanup", labels: [] }), false);
  assert.equal(isBugIssue({ title: "", labels: [] }), false);
});

test("isTddIssue: test-first covers bugs plus fix/feature/enhancement/story; tasks, refactors and docs stay out", () => {
  // game #2577's title: the old bug-only gate skipped it.
  assert.equal(isTddIssue({ title: "fix: M3 ending says 'You accepted the red tag' when the player never accepted it (playtest #2)", labels: ["agent-filed"] }), true);
  assert.equal(isTddIssue({ title: "feature: Bell Archive ending", labels: ["agent-filed"] }), true);
  assert.equal(isTddIssue({ title: "Enhancement: phone tray spacing", labels: [] }), true);
  assert.equal(isTddIssue({ title: "story: ending card shows one archive line", labels: [] }), true);
  assert.equal(isTddIssue({ title: "aftersign e2e RED on main", labels: ["type:bug"] }), true);
  assert.equal(isTddIssue({ title: "untyped title", labels: ["type:feature"] }), true);
  assert.equal(isTddIssue({ title: "task: debug overlay cleanup", labels: [] }), false);
  assert.equal(isTddIssue({ title: "refactor: split ioLoopCopy", labels: [] }), false);
  assert.equal(isTddIssue({ title: "spec: #2600 research and design", labels: [] }), false);
  assert.equal(isTddIssue({ title: "", labels: [] }), false);
});
