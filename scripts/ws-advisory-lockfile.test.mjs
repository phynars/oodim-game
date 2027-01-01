// GHSA-8862-65x6-997w (#3802): ws >=8.0.0 <8.23.4 has a DoS via unaborted
// decompression after the payload limit is exceeded. The lockfile must not
// resolve any ws inside that range.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const parse = (v) => v.split(/[.+-]/).slice(0, 3).map(Number);
const lt = (a, b) => {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] < b[i];
  return false;
};

test("package-lock.json resolves no ws inside GHSA-8862-65x6-997w (>=8.0.0 <8.23.4)", () => {
  const lock = JSON.parse(readFileSync(new URL("../package-lock.json", import.meta.url), "utf8"));
  const found = Object.entries(lock.packages ?? {})
    .filter(([path]) => path === "node_modules/ws" || path.endsWith("/node_modules/ws"))
    .map(([path, meta]) => ({ path, version: meta.version }));
  assert.ok(found.length > 0, "expected ws in package-lock.json");
  const vulnerable = found.filter(({ version }) => {
    const v = parse(version);
    return !lt(v, [8, 0, 0]) && lt(v, [8, 23, 4]);
  });
  assert.deepEqual(vulnerable, [], `vulnerable ws resolved: ${JSON.stringify(vulnerable)}`);
});
