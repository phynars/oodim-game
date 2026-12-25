import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { noChangeOutcome } from "./served-replay.mjs";

const command = "AFTERSIGN_FULL_ROUTE=1 npx playwright test aftersign/e2e/job-acceptance-shortcut-choices.spec.ts";
assert.deepEqual(noChangeOutcome({ command, exit: "0", tests: "6", trackedFiles: "0" }), {
  outcome: "verified_no_change",
  command,
  exitCode: 0,
  testCount: 6,
  changedTrackedFiles: 0,
  createCodePr: false,
});
assert.throws(() => noChangeOutcome({ command, exit: "1", tests: "6", trackedFiles: "0" }), /--exit 0/);
assert.throws(() => noChangeOutcome({ command, exit: "0", tests: "6", trackedFiles: "1" }), /--tracked-files 0/);

const script = fileURLToPath(new URL("./served-replay.mjs", import.meta.url));
const cli = (...args) => execFileSync(process.execPath, [script, "no-change", "--command", command, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const output = cli("--exit", "0", "--tests", "6", "--tracked-files", "0");
assert.deepEqual(JSON.parse(output), noChangeOutcome({ command, exit: 0, tests: 6, trackedFiles: 0 }));
for (const args of [
  ["--exit", "1", "--tests", "6", "--tracked-files", "0"],
  ["--exit", "0", "--tests", "6", "--tracked-files", "1"],
  ["--exit", "0", "--tests", "not-a-count", "--tracked-files", "0"],
]) {
  assert.throws(() => cli(...args), (error) => error.status === 2 && /no-change requires/.test(error.stderr.toString()));
}
