// #3433: agar/server (the Worker) must be typechecked by a step CI runs.
// CI's agar job runs `npm run typecheck:agar`; this asserts that script
// reaches `typecheck:agar-server` (tsc -p agar/server/tsconfig.json).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const scripts = pkg.scripts ?? {};

/** Script names reachable from `name` through `npm run <x>` chains. */
function reachable(name, seen = new Set()) {
  if (seen.has(name) || !(name in scripts)) return seen;
  seen.add(name);
  for (const m of scripts[name].matchAll(/npm run ([\w:.-]+)/g)) reachable(m[1], seen);
  return seen;
}

test('typecheck:agar-server typechecks the agar Worker tsconfig', () => {
  assert.match(scripts['typecheck:agar-server'] ?? '', /tsc --noEmit -p agar\/server\/tsconfig\.json/);
});

test('CI agar job runs typecheck:agar', () => {
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
  assert.match(ci, /npm run typecheck:agar"/);
});

test('typecheck:agar reaches typecheck:agar-server (so CI typechecks agar/server)', () => {
  assert.ok(
    reachable('typecheck:agar').has('typecheck:agar-server'),
    `typecheck:agar = ${JSON.stringify(scripts['typecheck:agar'])} does not run typecheck:agar-server`,
  );
});
