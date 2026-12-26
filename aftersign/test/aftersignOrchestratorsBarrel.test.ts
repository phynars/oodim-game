import { readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import * as barrel from "../orchestrators/index.js";

// #3220: `aftersign/orchestrators/index.js` is the public composition
// surface for the orchestrators extracted from main.js. This test fails
// when:
//  - a new orchestrator module is added under orchestrators/ but left out
//    of the barrel (the directory scan finds it, the barrel doesn't have it);
//  - two modules export the same name, which ESM `export *` drops silently
//    (the name goes missing from the barrel);
//  - the barrel re-exports a different binding than the module's own.

const here = dirname(fileURLToPath(import.meta.url));
const orchestratorsDir = join(here, "..", "orchestrators");

const listOrchestratorModules = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return listOrchestratorModules(full);
    return entry.name.endsWith("-orchestrator.js") || entry.name === "recognition-beat.js" ? [full] : [];
  });

describe("aftersign/orchestrators barrel (#3220)", () => {
  const modules = listOrchestratorModules(orchestratorsDir);

  it("finds the orchestrator modules on disk", () => {
    expect(modules.length).toBeGreaterThanOrEqual(12);
  });

  it.each(modules.map((m) => [relative(orchestratorsDir, m), m]))(
    "re-exports every export of %s unchanged",
    async (_name, modulePath) => {
      const mod = (await import(modulePath)) as Record<string, unknown>;
      const names = Object.keys(mod);
      expect(names.length).toBeGreaterThan(0);
      for (const name of names) {
        expect(barrel, `barrel is missing ${name}`).toHaveProperty(name);
        expect((barrel as Record<string, unknown>)[name]).toBe(mod[name]);
      }
    },
  );
});
