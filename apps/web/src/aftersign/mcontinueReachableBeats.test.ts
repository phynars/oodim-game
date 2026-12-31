import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Strip block and line comments so a comment naming a beat id can never
// satisfy (or break) these guards. Line comments are only stripped when
// `//` is not part of a string/URL (`"http://…"`).
const stripComments = (source: string): string =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");

const read = (path: string) => stripComments(readFileSync(resolve(path), "utf8"));

const servedSource = read("aftersign/main.js");
const choiceSource = read("aftersign/orchestrators/choice-orchestrator.js");
const resolverSource = read("aftersign/src/ioDialogueResolver.js");

const RECOGNITION = "io-return-recognition";
const RETURN_TONE = "return-tone-choice";
const NEXT_JOB = "io-next-job";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// A transition is wired when a handler gates on `scene.beat !== from`
// and the next `setBeat(...)` after that gate targets `to`. #3781: the
// orchestrator reads `state.scene.beat` and calls `episode.setBeat` through
// grouped interfaces (formerly `deps.state…` / `deps.setBeat`).
const transition = (from: string, to: string) =>
  new RegExp(
    `\\bstate\\.scene\\.beat !== "${escape(from)}"\\)\\s*\\{\\s*return;\\s*\\}`
      + `(?:(?!setBeat\\()[\\s\\S])*`
      + `(?:deps|episode)\\.setBeat\\("${escape(to)}"\\)`,
  );

// Deadline: 2026-08-22. Founder bar from docs/flagship/BRIEF.md:
// "The milestone metric is beats reachable on the served page."
// This guard keeps M-CONTINUE anchored to the player-visible AFTERSIGN
// served module, not to contract-only files or narrative harness depth.
describe("M-CONTINUE served-page reachability", () => {
  it("routes all three M-CONTINUE beats through the served AFTERSIGN module", () => {
    // main.js's sceneIdForBeat switch is the served routing table.
    const sceneTable = servedSource.match(
      /const sceneIdForBeat = \(beat\) => \{[\s\S]*?\n\};/,
    )?.[0];
    expect(sceneTable).toBeDefined();
    expect(sceneTable).toMatch(
      new RegExp(
        `case "${RECOGNITION}":\\s*case "${RETURN_TONE}":\\s*case "${NEXT_JOB}":\\s*return "io-return";`,
      ),
    );
    // main.js mounts the orchestrator that owns the transitions and
    // the resolver that speaks each beat.
    expect(servedSource).toContain(
      'import { createChoiceOrchestrator } from "./orchestrators/choice-orchestrator.js";',
    );
    expect(servedSource).toMatch(/createChoiceOrchestrator\(\{/);
    expect(servedSource).toContain(
      'import { resolveIoDialogue } from "./src/ioDialogueResolver.js";',
    );
    for (const beat of [RECOGNITION, RETURN_TONE, NEXT_JOB]) {
      expect(resolverSource).toContain(`if (beat === "${beat}")`);
    }
  });

  it("wires recognition → return-tone → next-job as gated transitions", () => {
    expect(choiceSource).toMatch(transition(RECOGNITION, RETURN_TONE));
    expect(choiceSource).toMatch(transition(RETURN_TONE, NEXT_JOB));
    // The flow never shortcuts recognition straight to the next job.
    expect(choiceSource).not.toMatch(transition(RECOGNITION, NEXT_JOB));
  });

  it("ignores beat ids that appear only in comments", () => {
    const commented = stripComments(
      `// deps.state.scene.beat !== "${RECOGNITION}") { return; } deps.setBeat("${NEXT_JOB}")\n`
        + `/* case "${RETURN_TONE}": */`,
    );
    expect(commented).not.toContain(RECOGNITION);
    expect(commented).not.toContain(RETURN_TONE);
    expect(stripComments('const u = "https://game.oodim.com";')).toContain("https://game.oodim.com");
  });
});
