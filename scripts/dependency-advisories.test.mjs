// Dependency advisory regression guard (#3803).
// GHSA-rx28-c24h-x234: ws < 8.23.4 (high). Every `ws` copy in the lockfile
// must resolve to a patched version, and the npm override that forces it
// must stay in package.json so a transitive bump can't reintroduce it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

function cmp(a, b) {
  const pa = a.split(/[.-]/).slice(0, 3).map(Number);
  const pb = b.split(/[.-]/).slice(0, 3).map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

const PATCHED_WS = "8.23.4";

test("every locked ws resolves to >= 8.23.4 (GHSA-rx28-c24h-x234)", () => {
  const copies = Object.entries(lock.packages ?? {}).filter(([k]) => /(^|\/)node_modules\/ws$/.test(k));
  assert.ok(copies.length > 0, "expected ws in package-lock.json");
  for (const [path, meta] of copies) {
    const major = Number(meta.version.split(".")[0]);
    if (major !== 8) continue; // advisory range is the 8.x line
    assert.ok(cmp(meta.version, PATCHED_WS) >= 0, `${path} is ${meta.version}, vulnerable to GHSA-rx28-c24h-x234`);
  }
});

test("package.json keeps the ws override on the patched line", () => {
  const spec = pkg.overrides?.ws;
  assert.ok(spec, "overrides.ws missing from package.json");
  assert.ok(cmp(spec.replace(/^[^\d]*/, ""), PATCHED_WS) >= 0, `overrides.ws=${spec} allows a vulnerable ws`);
});
