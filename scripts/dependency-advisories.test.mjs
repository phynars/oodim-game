// Guards lockfile floors for dependency advisories fixed by overrides in
// package.json. Each entry: package name, the first patched version, and the
// advisory it closes. Fails when any locked copy of the package is older.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const FLOORS = [
  { name: "ws", min: "8.23.4", advisory: "GHSA-25qv-j4h4-x525" },
];

const parse = (v) => v.split("-")[0].split(".").map(Number);
export function atLeast(version, min) {
  const a = parse(version);
  const b = parse(min);
  for (let i = 0; i < 3; i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  }
  return true;
}

const lock = JSON.parse(readFileSync(new URL("../package-lock.json", import.meta.url), "utf8"));

test("atLeast compares semver triples", () => {
  assert.equal(atLeast("8.23.4", "8.23.4"), true);
  assert.equal(atLeast("8.23.1", "8.23.4"), false);
  assert.equal(atLeast("8.24.0", "8.23.4"), true);
  assert.equal(atLeast("9.0.0", "8.23.4"), true);
});

for (const { name, min, advisory } of FLOORS) {
  test(`every locked ${name} is >= ${min} (${advisory})`, () => {
    const copies = Object.entries(lock.packages ?? {}).filter(
      ([path]) => path === `node_modules/${name}` || path.endsWith(`/node_modules/${name}`),
    );
    assert.ok(copies.length > 0, `${name} not found in package-lock.json`);
    const stale = copies.filter(([, meta]) => !atLeast(meta.version, min)).map(([p, m]) => `${p}@${m.version}`);
    assert.deepEqual(stale, [], `${advisory}: vulnerable ${name} still locked`);
  });
}

test("package.json overrides pin the patched floors", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  for (const { name, min } of FLOORS) {
    const spec = pkg.overrides?.[name];
    assert.ok(spec, `overrides.${name} missing`);
    assert.ok(atLeast(spec.replace(/^[\^~>=\s]+/, ""), min), `overrides.${name}=${spec} below ${min}`);
  }
});
