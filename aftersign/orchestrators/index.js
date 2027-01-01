// AFTERSIGN orchestrators — public composition surface (#3220).
//
// One import point for every orchestrator factory extracted from
// `aftersign/main.js`. Composition code outside main.js (tests, future
// entry points) should import from here rather than reaching into the
// individual module files.
//
// main.js imports only the Io voice resolvers through this barrel, so it is
// part of the served module graph; every other consumer today is a test.
// main.js's other orchestrator imports still
// use their own paths on purpose: the served-surface contract tests
// (apps/web/src/aftersign/servedSurface.contract.test.ts) pin those exact
// `from "./orchestrators/<name>.js"` specifiers. Moving them onto this
// barrel means updating those pins in the same PR.
//
// `export *` silently drops a name that two modules both export, so
// aftersign/test/aftersignOrchestratorsBarrel.test.ts checks that every
// module's exports reach this barrel unchanged.

export * from "./choice-orchestrator.js";
export * from "./dialogue-scroll-orchestrator.js";
export * from "./dialogue/line-orchestrator.js";
export * from "./episode-orchestrator.js";
export * from "./job-orchestrator.js";
export * from "./movement-orchestrator.js";
export * from "./packet-orchestrator.js";
export * from "./packet-release.js";
export * from "./boot-screen.js";
export * from "./boot-session.js";
export * from "./persistence-orchestrator.js";
export * from "./presentation-orchestrator.js";
export * from "./beat-text-renderer.js";
export * from "./publish-orchestrator.js";
export * from "./scene-orchestrator.js";
export * from "./voice-orchestrator.js";
export * from "./recognition-beat.js";

export { createInitialState } from "../src/runtime/initialState.js";
