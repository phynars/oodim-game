# Verified no-change outcome (harness contract)

Refs #3651. Precedent: #3457, where the served route witness passed and
repeated implementation attempts converged on an empty diff and hit the
give-up path.

## What it is

A route run that **exits 0, passes at least one test, and leaves no tracked
file changed** is a `verified_no_change` outcome. It is evidence that main
already does what the issue asks. It is not a failure and it is not a reason
to open a code PR.

## How to produce it

```sh
node scripts/served-replay.mjs no-change --command "AFTERSIGN_FULL_ROUTE=1 npx playwright test aftersign/e2e/job-acceptance-shortcut-choices.spec.ts --config aftersign/playwright.config.ts --workers=1 --retries=0 --reporter=list"
```

The script runs the command itself and works out every field from what it
sees. The caller asserts nothing:

| field | source |
|---|---|
| `command` | the `--command` argument |
| `exitCode` | the command's process exit status |
| `testCount` | the `N passed` line in Playwright's summary (stdout+stderr) |
| `changedTrackedFiles` | `git status --porcelain --untracked-files=no` after the run |
| `createCodePr` | always `false` |
| `outcome` | `verified_no_change`, or `not_verified` with `reasons` |

The command's own output goes to stderr. Stdout carries one JSON line. The
process exits 0 only for `verified_no_change`, exits 1 for `not_verified`,
and exits 2 on a usage error.

## What a consumer must do

On `verified_no_change`, a harness (the oodim engine's implement and iterate
loop) must:

1. stage nothing and open no code PR,
2. record the JSON as the session's evidence (for oodim, `pr_intent` with
   `open: false` plus the outcome in the reply, or `satisfied_by` when a
   merged PR delivered the issue), and
3. not count the empty diff as a failed attempt or a give-up.

This repo ships only the producer and its tests. Nothing in this repo reads
the outcome, because the harness that decides whether to open a PR lives in
phynars/oodim. Wiring that consumer is follow-up work in phynars/oodim.

## Tests

`scripts/served-replay-no-change.test.mjs` covers the pure functions, and it
runs the CLI against a temporary git repo for three cases: a passing run with
no change, a failing run, and a run that edits a tracked file. CI runs it
through `scripts/served-replay.test.mjs`, which imports it, in ci.yml's
served-gate job. `npm run test:served-replay-no-change` runs it alone.
