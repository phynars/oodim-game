// Route checkpoints: play the story up to a beat once, then start later runs
// there (oodim docs/plan/box-test-time-design.md, 2026-11-27).
//
// Why: 58 specs replayed the story from the first job to reach the beat they
// test. In the avatar box that replay was 68% of test time (7 days to 11-26);
// one traced Act II test spent 12.8 of 17.2 s on the route and 0.6 s on the
// change it was about.
//
// Two modes, chosen by the environment, never by the spec:
//   PLAY  - CI, the served replay on game.oodim.com (AFTERSIGN_BASE_URL), or
//           AFTERSIGN_FULL_ROUTE=1. Opens the game and taps every step. The
//           merge gate and the live evidence always come from this mode.
//   SEED  - everywhere else (the avatar box, a laptop). Writes the recorded
//           end state of the route into THIS test's own player and slot, the
//           way the client saves (PUT /aftersign/save/<player>/<slot> and
//           POST /player-memory), opens the game, and re-checks the route's
//           trailing beat/see steps so a bad seed fails loudly. With no
//           fixture for the route (or one recorded for other steps) it plays
//           the route and records the fixture, so the next run seeds.
//
// Routes are defined once, in helpers/routes.ts. Fixtures live in
// aftersign/e2e/checkpoints/<route name>.json and are checked by
// checkpoints.spec.ts in CI: it plays each registered route that has a
// fixture and requires the same saved state. Re-record one with
//   AFTERSIGN_RECORD_ROUTES=1 npx playwright test <spec> --config aftersign/playwright.config.ts
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, type Page } from "@playwright/test";

const WAIT_MS = 15_000;
const FIXTURE_DIR = fileURLToPath(new URL("../checkpoints/", import.meta.url));
const PLAYER = "{{player}}";
const SLOT = "{{slot}}";

/** A named route: `helpers/routes.ts` holds every one the specs use. */
export type Route = { name: string; steps: RouteStep[] };

/** One step of a route. `tap` waits for the control to be visible, then taps
 *  it; `beat` waits for `[data-beat-id=<id>]`; `see` waits for a selector. */
export type RouteStep = { tap: string } | { beat: string } | { see: string };

export const tap = (selector: string): RouteStep => ({ tap: selector });
export const choice = (id: string): RouteStep => ({ tap: `button[data-choice-id="${id}"]:not([disabled])` });
export const beat = (id: string): RouteStep => ({ beat: id });
export const see = (selector: string): RouteStep => ({ see: selector });

export type RouteMode = "play" | "seed";

export function routeMode(env: NodeJS.ProcessEnv = process.env): RouteMode {
  if (env.CI || env.AFTERSIGN_BASE_URL || env.AFTERSIGN_FULL_ROUTE === "1") return "play";
  return "seed";
}

type Fixture = {
  name: string;
  stepsHash: string;
  steps: RouteStep[];
  save: unknown;
  facts: Record<string, unknown> | null;
};

export const stepsHash = (steps: RouteStep[]): string =>
  createHash("sha256").update(JSON.stringify(steps)).digest("hex").slice(0, 16);

const fixturePath = (name: string): string => {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) throw new Error(`route name "${name}": use lowercase letters, digits and dashes`);
  return `${FIXTURE_DIR}${name}.json`;
};

export function readFixture(name: string): Fixture | null {
  const path = fixturePath(name);
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")) as Fixture;
}

/** The player and slot a game URL names (`?player=` and `?slot=`). */
export function identityOf(url: string): { player: string; slot: string } {
  const q = new URL(url, "http://x/").searchParams;
  const player = q.get("player");
  const slot = q.get("slot");
  if (!player || !slot) throw new Error(`playRoute needs ?player= and ?slot= in the URL (got ${url})`);
  return { player, slot };
}

const swap = (value: unknown, from: { player: string; slot: string }, to: { player: string; slot: string }): unknown => {
  // Ids appear whole (player.id) and inside other ids (`session-<slot>`).
  const text = JSON.stringify(value);
  return JSON.parse(text.split(from.player).join(to.player).split(from.slot).join(to.slot));
};

/** `inViewport`: each tapped control must be wholly inside the viewport before
 *  its tap, as a phone player needs it with no swipe (applies when played).
 *  `revealedInView`: before each tap, and at the route's end, every enabled
 *  control that was not on screen at the previous tap (discovered from the
 *  page, never from a list of names) must be wholly inside the viewport
 *  (#3098 / #3128). Playwright's tap() auto-scrolls its target, so the check
 *  runs BEFORE the tap. */
export type PlayOptions = { inViewport?: boolean; revealedInView?: boolean; revealedElementsInView?: boolean };

// Every rendered, text-bearing non-button leaf in the story panel as
// "<key>\u0000<top>\u0000<bottom>". The structural key lets the replay detect
// both appended acknowledgements and existing dialogue that becomes visible.
function revealedElementKeysInPage(): string[] {
  const panel = document.querySelector(".hud .panel");
  if (!panel) return [];
  const pathOf = (el: Element): string => {
    const parts: string[] = [];
    // Include each sibling position so repeated acknowledgement or dialogue
    // leaves with matching text remain distinct. A newly inserted sibling can
    // re-key later leaves, so this tracker intentionally treats them as fresh.
    for (let node: Element | null = el; node && node !== panel; node = node.parentElement) {
      const siblings = node.parentElement ? Array.from(node.parentElement.children) : [node];
      const position = siblings.indexOf(node);
      parts.unshift(node.id ? `${node.tagName}#${node.id}` : `${node.tagName}[${position}]`);
      if (node.id) break;
    }
    return parts.join("/");
  };
  return Array.from(panel.querySelectorAll("*"))
    .filter((el) => el.tagName !== "BUTTON" && !el.querySelector("button"))
    .filter((el) => !Array.from(el.children).some((child) => (child.textContent || "").trim()))
    .filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden" && (el.textContent || "").trim();
    })
    .map((el) => {
      const r = el.getBoundingClientRect();
      return `${pathOf(el)}|${(el.textContent || "").trim().slice(0, 80)}\u0000${r.top}\u0000${r.bottom}`;
    });
}

/** Fails unless every newly revealed non-button panel element is wholly inside
 * the phone viewport (1 px slack). One exception: when the newly revealed
 * content spans more than one screen, no scroll position can show all of it,
 * so later new lines may sit below the fold, but only if the first new
 * element (lowest top) is wholly in view and no new element is clipped above
 * the viewport (#3371 AC-2). */
export async function expectRevealedElementsInView(page: Page, seen: Set<string>, context = ""): Promise<void> {
  await expect
    .poll(
      async () => {
        const height = await page.evaluate(() => window.innerHeight);
        const fresh = (await page.evaluate(revealedElementKeysInPage))
          .map((k) => k.split("\u0000"))
          .filter(([key]) => !seen.has(key))
          .map(([key, top, bottom]) => ({ key, top: Number(top), bottom: Number(bottom) }));
        const outside = fresh.filter(({ top, bottom }) => top < -1 || bottom > height + 1);
        if (outside.length === 0) return [];
        // #3371 AC-2: the FIRST newly revealed element (lowest top) must be
        // wholly in view. Only when it is, and the new content is taller than
        // the screen, may later new lines continue below the fold.
        const first = fresh.reduce((a, b) => (b.top < a.top ? b : a));
        const firstInView = first.top >= -1 && first.bottom <= height + 1;
        const spanBottom = Math.max(...fresh.map((e) => e.bottom));
        const tallerThanScreen = spanBottom - first.top > height + 1;
        const onlyBelow = outside.every(({ top }) => top >= -1);
        if (firstInView && tallerThanScreen && onlyBelow) return [];
        return outside.map(({ key, top, bottom }) => `${key} @ ${Math.round(top)}..${Math.round(bottom)}`);
      },
      { message: `every newly revealed panel element is fully inside the phone viewport before the next tap${context}`, timeout: WAIT_MS },
    )
    .toEqual([]);
}

// Every enabled, rendered button as "<key>\u0000<top>\u0000<bottom>". The key
// is its id and data-* attributes (minus ones that change with press/feel/
// tap-confirm/feedback state) and its text. Runs in the page: it must not
// close over anything.
function controlKeysInPage(): string[] {
  return Array.from(document.querySelectorAll("button:not([disabled])"))
    .filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
    })
    .map((el) => {
      const attrs = Array.from(el.attributes)
        .filter((a) => a.name === "id" || a.name.startsWith("data-"))
        .filter((a) => !/feel|state|press|armed|confirm|feedback/i.test(a.name))
        .map((a) => `${a.name}=${a.value}`)
        .sort()
        .join("&");
      const r = el.getBoundingClientRect();
      return `${attrs}|${(el.textContent || "").trim()}\u0000${r.top}\u0000${r.bottom}`;
    });
}

/** One coherent route-boundary snapshot, so control and leaf baselines share
 * viewport geometry and one browser crossing. This runs after Playwright
 * serializes it into the page, so it is deliberately self-contained. */
function revealBaselineInPage({ includeControls, includeElements }: { includeControls: boolean; includeElements: boolean }) {
  const controls = !includeControls
    ? []
    : Array.from(document.querySelectorAll("button:not([disabled])"))
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
        })
        .map((el) => {
          const attrs = Array.from(el.attributes)
            .filter((a) => a.name === "id" || a.name.startsWith("data-"))
            .filter((a) => !/feel|state|press|armed|confirm|feedback/i.test(a.name))
            .map((a) => `${a.name}=${a.value}`)
            .sort()
            .join("&");
          const r = el.getBoundingClientRect();
          return `${attrs}|${(el.textContent || "").trim()}\u0000${r.top}\u0000${r.bottom}`;
        });
  const panel = document.querySelector(".hud .panel");
  const elements = !includeElements || !panel
    ? []
    : Array.from(panel.querySelectorAll("*"))
        .filter((el) => el.tagName !== "BUTTON" && !el.querySelector("button"))
        .filter((el) => !Array.from(el.children).some((child) => (child.textContent || "").trim()))
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden" && (el.textContent || "").trim();
        })
        .map((el) => {
          const parts: string[] = [];
          for (let node: Element | null = el; node && node !== panel; node = node.parentElement) {
            const siblings = node.parentElement ? Array.from(node.parentElement.children) : [node];
            const position = siblings.indexOf(node);
            parts.unshift(node.id ? `${node.tagName}#${node.id}` : `${node.tagName}[${position}]`);
            if (node.id) break;
          }
          const r = el.getBoundingClientRect();
          return `${parts.join("/")}|${(el.textContent || "").trim().slice(0, 80)}\u0000${r.top}\u0000${r.bottom}`;
        });
  return { height: window.innerHeight, controls, elements };
}

/** Keys of every enabled, rendered button on the page now. */
export async function enabledControlKeys(page: Page): Promise<string[]> {
  return (await page.evaluate(controlKeysInPage)).map((k) => k.split("\u0000")[0]);
}

/** Keys of enabled, rendered buttons wholly in the viewport now. */
async function visibleControlKeys(page: Page): Promise<string[]> {
  const height = await page.evaluate(() => window.innerHeight);
  return (await page.evaluate(controlKeysInPage))
    .map((k) => k.split("\u0000"))
    .filter(([, top, bottom]) => Number(top) >= -1 && Number(bottom) <= height + 1)
    .map(([key]) => key);
}

/** Fails unless every enabled control not in `seen` lies wholly inside the
 *  viewport (1 px slack). Names each offender with its top..bottom. */
export async function expectRevealedControlsInView(page: Page, seen: Set<string>, context = ""): Promise<void> {
  await expect
    .poll(
      async () => {
        const height = await page.evaluate(() => window.innerHeight);
        return (await page.evaluate(controlKeysInPage))
          .map((k) => k.split("\u0000"))
          .filter(([key]) => !seen.has(key))
          .filter(([, top, bottom]) => Number(top) < -1 || Number(bottom) > height + 1)
          .map(([key, top, bottom]) => `${key} @ ${Math.round(Number(top))}..${Math.round(Number(bottom))}`);
      },
      { message: `every newly revealed control is fully inside the phone viewport before the next tap${context}`, timeout: WAIT_MS },
    )
    .toEqual([]);
}

async function runSteps(page: Page, steps: RouteStep[], options: PlayOptions = {}): Promise<void> {
  let seenControls: Set<string> | null = null;
  let seenElements: Set<string> | null = null;
  for (const s of steps) {
    if ("tap" in s) {
      const control = page.locator(s.tap);
      await expect(control, `route step tap ${s.tap}`).toBeVisible({ timeout: WAIT_MS });
      if (options.revealedInView && seenControls) await expectRevealedControlsInView(page, seenControls, ` (before route step tap ${s.tap})`);
      if (options.revealedElementsInView && seenElements) await expectRevealedElementsInView(page, seenElements, ` (before route step tap ${s.tap})`);
      if (options.revealedInView || options.revealedElementsInView) {
        const { height, controls, elements } = await page.evaluate(revealBaselineInPage, {
          includeControls: Boolean(options.revealedInView),
          includeElements: Boolean(options.revealedElementsInView),
        });
        if (options.revealedInView) {
          // A persistent control such as reset may have rendered below the fold
          // before the route starts; ignore it only after it has remained off
          // screen across this tap boundary.
          const current = controls.map((entry) => entry.split("\u0000"));
          seenControls = new Set(
            current
              .filter(([key, top, bottom]) => seenControls?.has(key) || (Number(top) >= -1 && Number(bottom) <= height + 1))
              .map(([key]) => key),
          );
        }
        if (options.revealedElementsInView) {
          const current = elements.map((entry) => entry.split("\u0000"));
          // Seed the baseline from leaves visible at this boundary, then retain
          // that prior baseline across later boundaries.
          seenElements = new Set(
            current
              .filter(([key, top, bottom]) => seenElements?.has(key) || (Number(top) >= -1 && Number(bottom) <= height + 1))
              .map(([key]) => key),
          );
        }
      }
      if (options.inViewport) await expect(control, `route step tap ${s.tap} is wholly in view`).toBeInViewport({ ratio: 1 });
      await control.tap();
    } else if ("beat" in s) {
      await expect(page.locator(`[data-beat-id="${s.beat}"]`), `route step beat ${s.beat}`).toBeVisible({ timeout: WAIT_MS });
    } else {
      await expect(page.locator(s.see), `route step see ${s.see}`).toBeVisible({ timeout: WAIT_MS });
    }
  }
  if (options.revealedInView && seenControls) await expectRevealedControlsInView(page, seenControls, " (at the route's end)");
  if (options.revealedElementsInView && seenElements) await expectRevealedElementsInView(page, seenElements, " (at the route's end)");
}

/** The steps after the last tap: what must be on screen at the route's end. */
const trailingChecks = (steps: RouteStep[]): RouteStep[] => {
  let i = steps.length;
  while (i > 0 && !("tap" in steps[i - 1])) i--;
  return steps.slice(i);
};

async function readSave(page: Page, id: { player: string; slot: string }): Promise<unknown> {
  const r = await page.request.get(`/aftersign/save/${encodeURIComponent(id.player)}/${encodeURIComponent(id.slot)}`);
  if (!r.ok()) return null;
  const body = await r.json();
  return body?.exists === false ? null : body?.payload ?? null;
}

async function readFacts(page: Page, player: string): Promise<Record<string, unknown> | null> {
  const r = await page.request.get(`/player-memory`, { headers: { "x-player-id": player } });
  if (!r.ok()) return null;
  return ((await r.json())?.facts as Record<string, unknown>) ?? null;
}

/** Reads the durable state once two reads 500 ms apart agree, so the route's
 *  last writes have landed. */
export async function settledState(page: Page, id: { player: string; slot: string }) {
  let last = "";
  let state: { save: unknown; facts: Record<string, unknown> | null } = { save: null, facts: null };
  await expect
    .poll(async () => {
      state = { save: await readSave(page, id), facts: await readFacts(page, id.player) };
      const now = JSON.stringify(state);
      const settled = state.save !== null && now === last;
      last = now;
      return settled;
    }, { timeout: 15_000, intervals: [500], message: "route: the save did not settle within 15 s after the last step" })
    .toBe(true);
  return state;
}

const ISO_TIME = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g;

/** The durable state with this test's ids as placeholders and every ISO
 *  timestamp masked: what must be equal between a fixture and a fresh play of
 *  its route. */
export function comparableState(
  state: { save: unknown; facts: unknown },
  id: { player: string; slot: string } | null,
): string {
  const swapped = id ? swap(state, id, { player: PLAYER, slot: SLOT }) : state;
  // `save.save.dirty` is masked: a route that ends just after a delivery races
  // the 1180 ms auto-advance persist for it, and every restore resets it to
  // false (aftersign/main.js boot and load), so it never changes a seeded run.
  // `lastSeenBucket` (#3447) is dropped: it is the UTC day period of the
  // save's wall-clock time, so like the masked timestamps it differs between
  // a fixture's recording and any later replay, and a seed without it boots
  // as a first-time player (coerceLastSeenBucket → null) on the same beat.
  return JSON.stringify(
    swapped,
    (key, value) => {
      if (key === "lastSeenBucket") return undefined;
      return key === "dirty" && typeof value === "boolean" ? "{{dirty}}" : value;
    },
    1,
  )
    .replace(ISO_TIME, "{{time}}");
}

/** Opens the URL and taps every step; records nothing. */
export async function playSteps(page: Page, url: string, steps: RouteStep[], options: PlayOptions = {}): Promise<void> {
  await page.goto(url, { waitUntil: "load" });
  await runSteps(page, steps, options);
}

/** Plays the route and writes its fixture. */
export async function recordRoute(page: Page, url: string, name: string, steps: RouteStep[]): Promise<void> {
  const id = identityOf(url);
  await page.goto(url, { waitUntil: "load" });
  await runSteps(page, steps);
  const state = await settledState(page, id);
  const placeholders = { player: PLAYER, slot: SLOT };
  const fixture: Fixture = {
    name,
    stepsHash: stepsHash(steps),
    steps,
    save: swap(state.save, id, placeholders),
    facts: state.facts ? (swap(state.facts, id, placeholders) as Record<string, unknown>) : null,
  };
  mkdirSync(FIXTURE_DIR, { recursive: true });
  writeFileSync(fixturePath(name), `${JSON.stringify(fixture, null, 1)}\n`);
}

/** Writes a fixture's end state into the URL's player and slot and opens it. */
export async function seedRoute(page: Page, url: string, fixture: Fixture): Promise<void> {
  const id = identityOf(url);
  const from = { player: PLAYER, slot: SLOT };
  const save = swap(fixture.save, from, id);
  const put = await page.request.put(`/aftersign/save/${encodeURIComponent(id.player)}/${encodeURIComponent(id.slot)}`, { data: { payload: save } });
  expect(put.ok(), `route seed: save PUT answered ${put.status()}`).toBe(true);
  if (fixture.facts && Object.keys(fixture.facts).length > 0) {
    const post = await page.request.post(`/player-memory`, { headers: { "x-player-id": id.player }, data: { facts: swap(fixture.facts, from, id) } });
    expect(post.ok(), `route seed: player-memory POST answered ${post.status()}`).toBe(true);
  }
  await page.goto(url, { waitUntil: "load" });
  await runSteps(page, trailingChecks(fixture.steps));
}

/**
 * Opens `url` (which names `?player=` and `?slot=`) and brings the game to the
 * end of the route: tapped in PLAY mode, seeded from the route's fixture in
 * SEED mode. Every route ends with a `beat` or `see` of where it lands;
 * seeding re-checks it. Returns what ran.
 */
export async function playRoute(page: Page, url: string, route: Route, options: PlayOptions = {}): Promise<"played" | "seeded" | "recorded"> {
  const { name, steps } = route;
  if (trailingChecks(steps).length === 0) throw new Error(`route "${name}": end the steps with a beat() or see() of where it lands`);
  if (routeMode() === "play" && process.env.AFTERSIGN_RECORD_ROUTES !== "1") {
    await playSteps(page, url, steps, options);
    return "played";
  }
  const fixture = readFixture(name);
  if (fixture && fixture.stepsHash === stepsHash(steps) && process.env.AFTERSIGN_RECORD_ROUTES !== "1") {
    await seedRoute(page, url, fixture);
    return "seeded";
  }
  await recordRoute(page, url, name, steps);
  return "recorded";
}
