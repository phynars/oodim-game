import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const servedSource = readFileSync(resolve("aftersign/main.js"), "utf8");
const resolverSource = readFileSync(resolve("aftersign/src/ioDialogueResolver.js"), "utf8");

// Deadline: 2026-08-22. Founder bar from docs/flagship/BRIEF.md:
// "The milestone metric is beats reachable on the served page."
// This guard keeps M-CONTINUE anchored to the player-visible AFTERSIGN
// served module, not to contract-only files or narrative harness depth.
describe("M-CONTINUE served-page reachability", () => {
  it("wires the resolver into the served AFTERSIGN module", () => {
    expect(servedSource).toContain('import { resolveIoDialogue } from "./src/ioDialogueResolver.js";');
    expect(servedSource).toContain("get resolveIoDialogue() { return resolveIoDialogue; },");
  });

  it("keeps the three M-CONTINUE beats as ordered resolver branches", () => {
    expect(resolverSource).toMatch(
      /if \(beat === "return-tone-choice"\)[\s\S]*if \(beat === "io-next-job"\)[\s\S]*if \(beat === "io-return-recognition"\)/,
    );
  });
});
