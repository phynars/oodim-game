import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { noChangeOutcome, passedCount, trackedChanges } from "./served-replay.mjs";

const SCRIPT = fileURLToPath(new URL("./served-replay.mjs", import.meta.url));

test("passedCount reads Playwright's list-reporter summary", () => {
  assert.equal(passedCount("Running 6 tests using 1 worker\n  ✓ 1 …\n\n  6 passed (2.4m)\n"), 6);
  assert.equal(passedCount("  1 failed\n  5 passed (2.0m)\n"), 5);
  assert.equal(passedCount("no summary here"), null);
});

test("trackedChanges lists porcelain lines only", () => {
  assert.deepEqual(trackedChanges(""), []);
  assert.deepEqual(trackedChanges(" M aftersign/src/a.ts\nM  b.ts\n"), [" M aftersign/src/a.ts", "M  b.ts"]);
});

test("noChangeOutcome: verified only for exit 0, ≥1 passed test, no tracked change; never a code PR", () => {
  const command = "AFTERSIGN_FULL_ROUTE=1 npx playwright test aftersign/e2e/job-acceptance-shortcut-choices.spec.ts";
  assert.deepEqual(noChangeOutcome({ command, exitCode: 0, testCount: 6, changedTrackedFiles: [] }), {
    outcome: "verified_no_change", command, exitCode: 0, testCount: 6, changedTrackedFiles: [], createCodePr: false,
  });
  for (const [input, reason] of [
    [{ exitCode: 1, testCount: 6, changedTrackedFiles: [] }, /exit 1/],
    [{ exitCode: 0, testCount: null, changedTrackedFiles: [] }, /no passed tests/],
    [{ exitCode: 0, testCount: 6, changedTrackedFiles: [" M a.ts"] }, /tracked file/],
  ]) {
    const out = noChangeOutcome({ command, ...input });
    assert.equal(out.outcome, "not_verified");
    assert.equal(out.createCodePr, false);
    assert.match(out.reasons.join("; "), reason);
  }
});

// The CLI observes the run itself: exit code from the process, test count from
// its output, tracked changes from `git status` after it. Nothing is asserted
// by the caller.
function withRepo(fn) {
  const dir = mkdtempSync(path.join(tmpdir(), "no-change-"));
  const git = (...args) => assert.equal(spawnSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...args], { cwd: dir }).status, 0);
  try {
    git("init", "-q");
    writeFileSync(path.join(dir, "tracked.txt"), "a\n");
    git("add", "tracked.txt");
    git("commit", "-qm", "init");
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const cli = (cwd, command) => spawnSync(process.execPath, [SCRIPT, "no-change", "--command", command], { cwd, encoding: "utf8" });

test("CLI: passing run with no tracked change → verified_no_change, exit 0", () => withRepo((dir) => {
  const r = cli(dir, `node -e "console.log('  6 passed (2.4m)')"`);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.outcome, "verified_no_change");
  assert.equal(out.exitCode, 0);
  assert.equal(out.testCount, 6);
  assert.deepEqual(out.changedTrackedFiles, []);
  assert.equal(out.createCodePr, false);
  assert.match(r.stderr, /6 passed/);
}));

test("CLI: failing run → not_verified, exit 1", () => withRepo((dir) => {
  const r = cli(dir, `node -e "console.log('  5 passed'); process.exit(1)"`);
  assert.equal(r.status, 1);
  const out = JSON.parse(r.stdout);
  assert.equal(out.outcome, "not_verified");
  assert.equal(out.exitCode, 1);
}));

test("CLI: run that edits a tracked file → not_verified, exit 1", () => withRepo((dir) => {
  const r = cli(dir, `node -e "require('fs').appendFileSync('tracked.txt','b');console.log('  6 passed')"`);
  assert.equal(r.status, 1);
  const out = JSON.parse(r.stdout);
  assert.equal(out.outcome, "not_verified");
  assert.deepEqual(out.changedTrackedFiles, [" M tracked.txt"]);
}));

test("CLI: no --command → usage, exit 2", () => withRepo((dir) => {
  const r = spawnSync(process.execPath, [SCRIPT, "no-change"], { cwd: dir, encoding: "utf8" });
  assert.equal(r.status, 2);
}));
