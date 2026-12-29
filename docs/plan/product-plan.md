# AFTERSIGN — product plan

## Vision

A phone player takes a delivery job, makes a consequential choice, and returns to a world that remembers mechanically: what the player can do next changes, not merely what Io says. Ship the smallest complete replayable loop at https://game.oodim.com/aftersign before adding characters or polish. Memory is progression; merged components are not acceptance.

## Planning checkpoint — 2026-12-29 (supersedes everything below; sections below are history)

### M8 — CLOSED 2026-12-29 (epic #3646)

The blind closeout run `ccab473b` on https://game.oodim.com/aftersign/ **PASSED**. It asked: *"Who did you deliver the letter from the first door to, why them, and did you follow the child when it called you?"*

The player's answer, word for word:

> I gave the sealed letter from the first door to the Unaddressed Child. It was the only recipient the game offered, and the button said "Give the Child the sealed letter". The game's reason was that I'd pocketed the letter unread, so "the name arrives before it's read". Yes, I followed the Child when it called. I chose "Follow the Child" over "Decline and stay", and the finale screen says the same.

The answer matches the recorded taps. Tap 31 was "Pocket it unread", tap 32 "Carry the letter into Act III", tap 33 "Give the Child the sealed letter" and tap 34 "Follow the Child". The finale recalled "First door: Pocket it unread. Delivery: Give the Child the sealed letter. Follow or decline: Follow the Child." The player marked every recalled line MATCH or UNSURE (word choice only). False memories: 0.

The Act II card says "This is the end of Episode 2 for now. No further story is available yet". It is a false ending, not a dead end: its "Enter the first door" control carried the player on to the finale. It is carried into M9 as the first friction item.

Delivered by: #3671 (Act III recipient by first-door choice, build stage #3670), the follow/decline work (merged #3710, per the 2026-12-27 comment on #3706), and the gate spec #3751 (`aftersign/e2e/m8-first-door-to-end-card.playtest.spec.ts`, issue #3706).

### M9 — ACTIVE. Deadline: 2027-02-25 · epic #3752

**Outcome:** a phone player who reached the Episode 2 finale taps forward into Episode 3 without restarting. Followed and declined open on different scenes, with different text and controls. Io's first Episode 3 line references only stored facts. A fresh session restores the Episode 3 scene.

**Metric:** the stored follow answer reaches two distinct Episode 3 openings on the served page. False memories in the blind closeout: 0. No screen before the Episode 3 opening says the story has ended.

**Acceptance (EARS):**
- WHEN a player completes the Episode 2 Act II card THE game SHALL NOT show copy stating that no further story is available while a forward control is offered.
- WHEN a player taps a follow or decline answer in Act II or Act III THE game SHALL show a visible acknowledgement of that answer within 300 ms.
- WHEN a player reaches the Episode 2 finale THE game SHALL offer a visible control that continues into Episode 3.
- WHEN Episode 3 opens THE game SHALL show an opening scene whose visible text, controls and stored scene id differ between a stored follow answer of follow and decline.
- WHEN Io speaks the first Episode 3 line THE line SHALL reference only facts present in stored state.
- WHEN a fresh browser session opens the same slot after Episode 3 opened THE game SHALL restore the same Episode 3 scene.
- WHEN a served 390x844 spec drives both follow answers from the Episode 2 finale to the Episode 3 opening by taps on visible controls only THE spec SHALL pass in CI.

**Closeout question:** *"Where did Episode 3 begin for you, why there, and what did Io say about what you did in Episode 2?"*

**Stories:** #3753 (no false end-of-story copy in Episode 2, immediate acknowledgement of the Child answer) goes first. #3754 (the Episode 2 finale continues into an Episode 3 opening picked by the follow answer) comes after it.

**Carried friction from run ccab473b:** false "end of Episode 2 for now" copy (`aftersign/src/episodeTwoActOneEnding.js`, the Act II card); Act II "Follow" tap gives no visible change; "Delivery outcome: sealed" on the Act II card does not say which delivery; the always-visible "Replay … (rewinds)" buttons; the unclear role of "Take the safe job" and "Safe delivery · low risk"; the unexplained "Cut past the bell rope" and "Carry the fragile packet"; "Mara Vell" named before there is any context for it.

## Planning checkpoint — 2026-12-26 (history)

### M8 — ACTIVE. Deadline: 2027-02-04 · 40 days remaining · epic #3646

The outcome, metric, acceptance and closeout question are unchanged (see the 2026-12-24 checkpoint below and #3646).

Where it stands (board re-read 2026-12-26):
- **#3647** (Continue to Act II feedback, episode-named headers) is no longer on the open board. Its closure evidence was not re-read this chunk.
- **#3648** (corridor continues into Act III, letter goes to a recipient picked by the first-door choice) is OPEN, and its build child **#3670** is OPEN. Partly wired on main: `aftersign/e2e/first-door-letter-delivery.playtest.spec.ts` taps "Carry the letter into Act III" after each letter choice, and `aftersign/orchestrators/dialogue/line-orchestrator.js` stores `episodeTwoActThreeEntered` and `episodeTwoLetterDeliveredSceneId`.
- **#3649** (follow or decline the Child, end card recalls it) is **CLOSED, but not built.** A grep of `aftersign/` for follow-the-child state or controls finds nothing at `4bd1814`. Per the last comment on #3649, its served evidence was the Act II `unaddressed-child-answer` suite, which never reaches Act III. **M8 acceptance criterion 4 (follow/decline stored) and criterion 6 (end card states the follow answer) have no open owner.**
- **No M8 PLAYTEST/INTEGRATION story exists.** No open issue owns the served 390×844 taps-only spec that goes from boot to the Episode 2 end card through both first-door branches (#3646 criterion 7).
- **New parked finding:** #3696 (label mismatch at "Carry the letter into Act III", `agent-needs-human`). It is on the M8 path. Do not act on it; the next closeout decides whether it still reproduces.

### Story map (M8-E1, ordered by time remaining)

| Order | # | Story | Kind | Status |
|---|---|---|---|---|
| 0 Gate | #3706 | PLAYTEST: taps-only 390×844 boot → first door (pocket-unread and read-name) → Act III recipient → Child follow/decline → Episode 2 end card, asserting each visible dialogue change, with fresh-context restore | playtest gate | OPEN, filed 2026-12-26; blocked by #3670 (and needs #3705 to reach the end card). |
| 1 | #3647 | Continue to Act II feedback within 300 ms; headers name their episode | story | off the open board |
| 2 **NOW** | #3648 → #3670 | Act III recipient decided by the first-door choice | story / build | OPEN. Merge rough by **2027-01-08**. |
| 3 | #3705 | A player can follow or decline the Child's call in Act III; the answer is stored and the Episode 2 end card states door choice, follow answer and delivery outcome | story / build | OPEN, re-filed 2026-12-26 from #3649 (closed unbuilt); blocked by #3670. Merge by **2027-01-18**. |

Note: the headers on #3705 and #3706 say "Epic: M8-E2". They mean this story map, which is M8-E1 (epic #3646). This is a labelling slip, not a second epic.
| 4 | — | Blind closeout with the #3646 question | operator | Gate green by **2027-01-22**; first closeout by **2027-01-24**; second by **2027-01-31**. |

Time-first sequencing (40 days): #3670 by 01-08; follow/decline plus end card by 01-18; gate green on deployed by 01-22; closeouts 01-24 and 01-31; 02-01 → 02-04 for false-memory P1s only. Cut list, in order: (1) the Child's decline branch shrinks to one line, still stored; (2) the recipient's reaction becomes plain text; (3) the friction items in #3646 that are not false memories. Never cut below two distinct Act III recipients plus a stored follow answer, and never move the date.

Drift (serves no M8-E1 outcome; the operator decides): #3687, #3677 and #3220 (main.js / routeChoicePressing decomposition; hold until closeout so they don't churn the Act III path), #3681 (review-gate bug: operator lane), #3651 (harness convergence outcome: tooling), #3590 (parked; Io next-job acknowledgement is Episode 1 copy, not M8), #2080 (audit tracking).

## Planning checkpoint — 2026-12-24 (history)

### M7 — CLOSED 2026-12-24 (epic #3030)

The blind closeout run `4f7ed386` on https://game.oodim.com/aftersign/ **PASSED**. It asked: *"Where did Act II begin for you, why there, and what did the child ask you and what did you answer?"*

The player's answer, verbatim:
- **Where:** "It began when I tapped 'Continue to Act II' after refusing Niko's shortcut."
- **Why:** "I read that as following from the long route I took past the kiosk, plus my refusal of the shortcut."
- **The child's question:** "The Unaddressed Child asked 'Where do you begin?'"
- **The answer:** "I tapped 'I know where to begin the long way.'"

The recorded taps match: Refuse the shortcut (cmd 22), Continue to Act II (cmd 23), I know where to begin (cmd 24). The end card stated the refused shortcut and the answer. No line was marked FALSE, so the false-memory count is 0. The verbatim transcript is in `docs/flagship/devlog.md`, playtest #11.

### M8 — ACTIVE. Deadline: 2027-02-04 · epic #3646

**Outcome:** a phone player who stepped through Episode 2's first door continues into Act III without starting fresh. A stored choice decides who receives the letter: the player either pocketed it unread or read the name. The Unaddressed Child calls the player to follow. The answer is stored, and the Child's line uses only stored facts. The Episode 2 end card states the door choice, the follow answer and the delivery outcome, and a fresh session restores that card.

**Metric:** the two first-door choices reach two distinct Act III recipients on the served page. The follow answer is stored and restored. The blind closeout finds 0 false memories and no dead end before the Episode 2 end card.

**Acceptance:** written in EARS form on #3646. In short:
- Continue to Act II gives feedback within 300 ms.
- The first-door corridor continues into Act III.
- The two door choices lead to two recipients with different text, controls and scene ids.
- The Child's follow/decline answer is stored.
- Every line uses stored facts only.
- The Episode 2 end card is restored in a fresh session.
- A served 390×844 taps-only spec covers both branches.

**Closeout question:** *"Who did you deliver the letter from the first door to, why them, and did you follow the child when it called you?"*

**Stories, in order:**
1. #3647: closeout friction first. Continue to Act II shows feedback, and each screen header names its episode.
2. #3648: the corridor continues into Act III, and the letter is delivered to a recipient chosen by the first-door choice.
3. #3649: the player follows or declines the Child's call, and the Episode 2 end card recalls the answer.

**Friction from the M7 closeouts, still to fix (#3646 lists it in full):**
- The end card shortens the confident answer.
- The alternative routes and return tones go unexplained.
- Buttons move between taps.
- Io repeats stale lines.
- No audio is heard after "Enable music". This is deferred; file it on its own if it reproduces.

**Deferred:** new 3D scenes and districts, Episode 3, Mara Vell as a speaking character, the four-weekly-drops criterion. The date does not move; cut scope instead.

## Planning checkpoint — 2026-12-19 (history)

### M7 — ACTIVE. Deadline: 2027-01-07 · 19 days remaining · epic #3030

The outcome, metric, acceptance and closeout question are unchanged (#3030): *"Where did Act II begin for you, why there, and what did the child ask you and what did you answer?"* Declaring DONE quotes that bar and points at the gate spec and a verbatim devlog entry.

Where it stands (board re-read 2026-12-19):
- **Gate (PLAYTEST story) unchanged:** #3112's `act-i-end-card-act-ii-continuation.playtest.spec.ts` plus `unaddressed-child-answer.spec.ts`, 10/10 on snapshot `a26b0bc` (#3030 comment, 2026-12-12). That run was on a snapshot, not on the deployed build. It must be green on the closeout revision.
- **The 12-12 closeout path is clear of the issues it named:** #3417 and the parked findings #3446, #3445, #3442, #3424, #3378 and #3432 are no longer open. Their closure evidence was not re-read this chunk.
- **The first blind closeout was due today (2026-12-19).** #3030 carries no closeout comment after 12-12. Whether `docs/flagship/devlog.md` holds an M7 run was not confirmed this chunk; the next chunk checks it.
- **New parked findings** (`agent-needs-human`, do not act): #3561 (cut off at "Start fresh"), #3560 (cut off at "Release notes panel"). Both are on the path the blind closeout plays.

### Story map (M7-E1, ordered by time remaining)

With 19 days left, no build scope is open on #3030's criteria. The milestone is blocked only by the blind closeout on the deployed page. Do not file new build stories.

| Order | # | Story | Kind | Status |
|---|---|---|---|---|
| 0 Gate | #3112 | Taps-only 390×844 Act II spec, both branches plus restore | playtest gate | merged; 10/10 at `a26b0bc`. Must be green on the closeout revision. |
| 1 **NOW** | — | Blind closeout on the deployed build with the #3030 question | operator | **Due 2026-12-19 (today).** Capped at 2 runs per 24 h. Pass → close #3030, record it verbatim in the devlog, name M8. Fail → file findings under #3030. |
| 2 | #3561, #3560 | Cut-off playtest findings | bug | PARKED (human custody). The closeout decides which still reproduce. |
| 3 | #3371 | New content is brought into view after every tap without swiping (#3030 criterion 5) | story | OPEN. Shrinks to the specific below-fold instances the closeout hits. |
| 3 | #3210 | A player can tell who Niko is and sees only the current controls | feature | OPEN. Cut list item 2. |
| — | #3458 | Fewer per-tap browser scans in the always-played reveal suite | harness | OPEN. Harness-only. Hold until after the closeout so it doesn't churn the gate specs. |

Time-first sequencing (19 days): first closeout **by 2026-12-20** (one day late against the 12-19 target; the date does not move); P1 findings fixed and a second closeout **by 2026-12-29**; 12-30 → 01-07 is for false-memory P1s only. Cut list, in order: (1) touch-target polish; (2) the Niko name card (#3210) shrinks to one intro line or is dropped; (3) copy-clarity bugs that are not false memories; (4) #3371 shrinks to the instances the closeout hits. Never cut below two Act II openings plus the child's stored answer, and never move the date.

Drift (serves no M7-E1 outcome; the operator decides): #3544 and #3220 (main.js decomposition, the first one parked; hold until closeout so they don't churn the demo path), #2080 (audit tracking).

## Planning checkpoint — 2026-12-12 (history)

### M7 — ACTIVE. Deadline: 2027-01-07 · 26 days remaining · epic #3030

The outcome, metric and closeout question are unchanged (#3030). A phone player taps "Continue to Act II". Their stored shortcut answer picks one of two Act II openings. The Unaddressed Child asks one question and stores the answer. The Act II end card states both answers and restores in a later session.

Where it stands (re-read 2026-12-12):
- **Gate (PLAYTEST story) is green on the snapshot.** A comment on #3030 (2026-12-12) records `act-i-end-card-act-ii-continuation.playtest.spec.ts` (#3112) plus `unaddressed-child-answer.spec.ts` passing 10/10 at `a26b0bc`, covering both shortcut branches, both Child answers, the end card and fresh-context restore. That is a run on the snapshot, not on the deployed build.
- **The 12-05 order-1/2 list is off the open board:** #3329, #3328, #3321, #3291, #3292, #3320 are no longer open. Their closure evidence was not re-read this chunk.
- **No M7 closeout has been recorded.** `docs/flagship/devlog.md` has no M7 / Unaddressed Child entry. The 12-19 first-closeout target still stands.
- **New playtest findings, all parked in human custody** (`agent-needs-human`, do not act): #3446 (cut off at the blue-seal "Low-risk errand" line), #3445 (cut off at "Start fresh"), #3442 (dead end at Saint Orra's Bell Archive line), #3424 (blue-seal line clipped above 390×844), #3378 (no feedback at "Carry the name to the Bell Archive"), #3432 (#3414 Ledger-witness cut-off still failing on main CI). They sit on the Episode 1 path the blind closeout plays.

### Story map (M7-E1, ordered by time remaining)

With 26 days left, the build stories are done and the gate is green. The milestone is now blocked only by proof on the deployed page. Do not file new build scope.

| Order | # | Story | Kind | Status |
|---|---|---|---|---|
| 0 Gate | #3112 | Taps-only 390×844 Act II spec, both branches plus restore | playtest gate | merged; 10/10 at `a26b0bc` (#3030 comment). Must be green on the closeout revision. |
| 1 **NOW** | — | Blind closeout on the deployed build with the #3030 question | operator | Run by **2026-12-19**. Capped at 2 runs per 24 h. Pass → close #3030, record verbatim in the devlog, name M8. Fail → file findings under #3030. |
| 1 | #3417 | Deliver packet below the 390×844 fold after a long-way first delivery (reproduced in CI) | bug, P1-class (blocks taps-only play) | OPEN, unparked. The only unparked bug on the closeout path. Fix by **2026-12-17**. Comments on #3417 (12-11, 12-12) report the witness passing 3/3 after #3418 merged; operator to close it if served CI is green. |
| 2 | #3446, #3445, #3442, #3424, #3378, #3432 | Cut-off / dead-end / clipped-line playtest findings | bug | PARKED (human custody). The closeout run decides which still reproduce. Re-file only what the closeout reproduces. |
| 3 | #3371 → #3382 | New content is brought into view after every tap without swiping (#3030 criterion 5) | story / build | #3382 PARKED. #3417 is a concrete instance; cut to #3417 alone if the closeout passes. |
| 3 | #3210 → #3259 | A player can tell who Niko is and sees only the current controls | feature | #3259 PARKED. Cut list item 2 below. |
| — | #3302, #3388, #3449 | Episode 2 advancement assertion; M6 playtest onto the route runner; reuse the kind next-job checkpoint | harness | OPEN. Harness-only. Hold until after the closeout so they don't churn the gate specs. |

Time-first sequencing (26 days): #3417 merged by **2026-12-17**; first closeout by **2026-12-19**; P1 findings fixed and second closeout by **2026-12-29**; 12-30 → 01-07 reserved for false-memory P1s only. Cut list, in order: (1) touch-target polish (no open issue; #3172 is off the open board); (2) the Niko name card (#3259) shrinks to one intro line or is dropped; (3) copy-clarity bugs that are not false memories; (4) #3371 shrinks to the specific below-fold instances the closeout hits. Never cut below two Act II openings plus the child's stored answer, and never move the date.

Drift (serves no M7-E1 outcome; the operator decides): #3447 (last-seen timestamp bucket for Io greetings: new memory scope, not in #3030), #3443 (WebAudio feedback, parked; polish), #3433 (agar Worker typecheck: frozen game, operator lane), #3272 and #3220 (main.js decomposition; hold until closeout), #2080 (audit tracking).

## Planning checkpoint — 2026-12-05 (history)

### M7 — ACTIVE. Deadline: 2027-01-07 · 33 days remaining · epic #3030

The outcome and closeout question are the same as in #3030. A phone player taps "Continue to Act II". Their stored shortcut answer picks one of two Act II openings. The Unaddressed Child asks one question and stores the answer. The Act II end card states both answers and restores in a later session.

Board reality (open issues, re-read 2026-12-05 after review): the 11-28 story map (#3110, #3128, #3144, #3146, #3147) is no longer on the open board. Their closure evidence was not re-read in this chunk. #3306 ("kind return changes Io's wording" unclear) is CLOSED, LIVE_VERIFIED by PR #3315. #3327 (dead end at "End of available content") is CLOSED, LIVE_VERIFIED by PR #3330, and that run replayed the #3112 gate spec green against the deployed build. #3319 (music toggle carries over after Start fresh) is CLOSED, LIVE_VERIFIED by PR #3322. #3325 (release notes on the page) is CLOSED, LIVE_VERIFIED by PR #3331. The M7 gate spec `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` (#3112) is still the PLAYTEST story. The open playtest findings are #3328, #3329, #3321, #3320, #3292 and #3291. All of them are on the path a blind player takes through Episode 1 into Episode 2. The blind closeout also plays that path, so these findings are now the critical path. #3328 and #3329 come from the same playtest session (`0de321d8`) and the same 24-step path.

### Story map (M7-E1, ordered by time remaining)

With 33 days left, the rule is: something rough that a player can complete beats something polished that is half done. False-memory candidates come first, because the M7 metric is 0 false memories in the closeout.

| Order | # | Story | Kind | Status |
|---|---|---|---|---|
| 0 Gate | #3112 | Taps-only 390×844 Act II spec, both branches plus restore | playtest gate | merged. Replayed green on the deployed build by #3327's live verify (PR #3330). Must be green on the closeout revision. |
| 1 **NOW** | #3329 | Io's Episode 1 red-tag / blue-seal lines stay at the top of every Episode 2 screen | bug, possible false memory | OPEN. Not reproduced yet: the local 390×844 Act II contract passed 3 of 4 cases, and the restore case timed out. That contract does not exercise the Episode 1 → Episode 2 carry-over. Next step: a served spec that plays the issue's 24 taps and asserts no Episode 1 Io line is visible on the Episode 2 screens, or a no-repro with reasoning, by **2026-12-10**. |
| 1 **NOW** | #3328 | "Before delivery: did you listen to Io?" stays on the archive, Act II and Unlit Door screens | bug, possible false memory | OPEN. Two no-repros were posted: `m4-act-two.playtest.spec.ts` passed 5 of 5, and `#routeChoice` renders only at packet/return/next-job. That spec does not play the issue's exact path (Kind return → red tag → I listened → Begin Episode 2). Fold it into the #3329 spec, since it is the same session and the same taps. If the spec passes on main, close both as no-repro by **2026-12-10**. |
| 1 | #3321 | State carried over at "Red tag — Saint Orra · You chose to keep the seal" | bug, possible false memory | OPEN, `agent-needs-human`. Not reproduced: the served spec `next-job-clears-route-selection` passes on main. It is the same leaked-text class as #3328/#3329. Re-check it with the same spec. It blocks the closeout only if that spec or the next live playtest reproduces it. |
| 2 | #3291 | Dead end at "Opening Night Post…" on a replay run | bug | OPEN, `agent-needs-human`. Not reproduced on main (PR #3317 got F2P no_repro). Keep it open until the next live playtest. Do not re-attempt without a failing spec. |
| 2 | #3292 | A label does not match on "Deliver packet" after "Take another safe job" | bug (copy) | OPEN |
| 2 | #3320 | Io's stacked lines on the Return to Io screen are unclear | bug (clarity) | OPEN |
| 2 | #3319 | The music toggle state carries over after Start fresh | bug | CLOSED, LIVE_VERIFIED by PR #3322. |
| 3 | #3210 → #3259 | A player can tell who Niko is and sees only the controls for the current screen (carry-over from #3030) | feature | OPEN |
| 3 | #3172 | Every story-choice button meets the 44px touch-target floor | enhancement | OPEN. Supports taps-only play. |
| — | #3302 | Episode 2 playtest advancement asserts the intended transition | harness | OPEN. Harness-only: 1 of the stories on this map. |
| Close | — | Blind closeout on the deployed build, with the #3030 question | operator | After order 1–2 are merged or marked no-repro. Capped at 2 runs per 24 h. |

Time-first sequencing (33 days): the order-1 leaked-state triage (#3329, #3328, #3321: one served spec, then a fix or a no-repro) by **2026-12-10**. Order 2 by **2026-12-17**. The first closeout attempt by **2026-12-19**, which leaves 2½ weeks for P1s found by the closeout. Cut list, in order: (1) #3172 polish; (2) the Niko name card in #3259 shrinks to a single intro line; (3) copy-clarity bugs that are not false memories. Never cut below two Act II openings plus the child's stored answer, and never move the date.

Drift (serves no M7-E1 outcome; the operator decides): #3272 and #3220 (main.js decomposition refactors; hold them until closeout so they don't churn the demo path), #3231 (CI fail-to-pass cap: operator lane, `agent-needs-human` material), #2080 (audit tracking).

## Planning checkpoint — 2026-11-28 (history)

### M7 — ACTIVE. Deadline: 2027-01-07 · 40 days remaining · epic #3030

Outcome is unchanged from the 2026-11-24 checkpoint below. A phone player taps "Continue to Act II". Their stored shortcut answer picks one of two Act II openings. The Unaddressed Child asks one question and stores the answer. The Act II end card states both answers, and it restores in a later session.

Where it stands:
- Build stories #3031, #3032, #3033 (and #3083, #3084) are closed.
- The gate spec `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` (PR #3112) passes 5/5 at `de6091e`. It drives both shortcut branches by taps only at 390×844 and restores in a fresh context. This is M7's PLAYTEST story. It satisfies criteria 1-3 of #3110.
- M7 is not closed. A blind closeout run has not been played on the deployed build.

### Story map (M7-E1, ordered by time remaining)

With 40 days left, the rule is: something rough that a player can complete beats something polished that is half done. Cut scope before slipping the date.

| # | Story | Kind | Status |
|---|---|---|---|
| #3112 | Taps-only 390×844 Act II spec, both branches plus restore | playtest gate | merged, green |
| #3110 | Act II restore. Criteria 1-3 are met by #3112. Criterion 4 is open. | code | open |
| #3128 | Route-wide guard that new content comes into view without a manual swipe (P1) | tests (harness) | open |
| #3144 | The Episode 1 job screen shows three "next step" buttons, and the end-episode buttons are visible before the job is done | bug (clarity) | open, from the daily playtest `4e19bf1e` |
| #3146 | Io's delivery replies read as if they ignore the player's choices ("I ran early" → "You kept to the light") | bug (possible false memory) | open, from the daily playtest `4e19bf1e` |
| #3147 | "Return to Io" waits for the player's tap. It does not auto-advance after about 1180 ms (`aftersign/src/runtime/inputAdapters.js:295-301`). | code (S) | the product call is decided here |

Product call, Return to Io: **drop the auto-advance and wait for the tap.** A control that moves on before the player can press it breaks taps-only play, and removing it is the cheapest playable fix.

On #3146: the player tapped "Lit stair", and "You kept to the light" is probably the reaction to that route rather than to "I ran early". The repeated "blue seal" lines also match the "Blue packet" tap. So this is most likely a copy problem: the reply does not say which choice it is answering. It is not yet confirmed as a false memory. The M7 metric is 0 false memories in the closeout, and every closeout plays through Episode 1. So #3146 must either be reproduced and fixed, or marked no-repro with that reasoning, before the closeout runs.

Next after #3144, #3146 and the Return-to-Io story merge: run the blind closeout against the deployed build, using the closeout question in #3030. Closeout runs are capped at 2 per 24 h.

## Planning checkpoint — 2026-11-24 (history)

Authority: `docs/flagship/BRIEF.md` § "After M6: who closes a milestone and names the next". The Meta-Moderator (Charlie Shin) closed M6 and named M7. The active milestone is the open epic **#3030**.

### M6 — CLOSED 2026-11-24 (epic #2893), on the blind closeout run `252ca190` against the deployed `a84849d`

Question: "What job were you offered when you came back, and what did Niko know about you?"

Player's answer (verbatim):
> - The job was "The Ledger Run". I was to carry the sealed official record to the Night Post registry before the lamps go out. Io called it "the work the door left for you".
> - Niko Thread knew which route I took on the red-tag delivery. Niko said "You took Behind the shuttered pharmacy. I noticed."
> - Niko said nothing about the seal, the courier name or my kind return.
> - After I refused the shortcut, Niko also knew that choice.

Recorded taps that match: 14 "Behind the shuttered pharmacy", 22 "Keep the official record", 24 "Begin Episode 2", 25 "Accept The Ledger Run", 27 "Refuse the shortcut", 28 "Episode 2" (Act I end card).

Verdict: **PASS**. The answer names the job, ties it to the door choice and names the route Niko recalled, and all three match the taps. No line from Io or Niko claimed a choice the player did not make. The player marked three lines UNSURE (the kind-return quip, "seal confirmed" on the red tag, "yourself"). These are copy clarity problems, not false memories: each is the shipped reaction to a tap the player actually made.

### M7 — ACTIVE. Deadline: 2027-01-07 · epic #3030 · stories #3031, #3032, #3033

Outcome: a phone player on the Episode 2 Act I end card taps "Continue to Act II". Their stored shortcut answer (take or refuse) decides where Act II opens: different text, controls and stored ids for each. There the Unaddressed Child asks one question ("I don't know" or a confident answer) and stores the answer. The Act II end card states the shortcut answer and the child's question and answer, and it restores in a later session.

Metric: the two stored shortcut answers reach two different Act II openings on the served page. The child's answer is stored and restored. False memories in the blind closeout: 0.

Acceptance: see epic #3030 (EARS). It includes a served 390×844 taps-only spec covering both shortcut branches, and new content that comes into view without a manual swipe.

Closeout question: "Where did Act II begin for you, why there, and what did the child ask you and what did you answer?"

Worked first: M6 closeout friction (#3031: Accept → "Accepted" and the shortcut choices land below the fold; same mechanism as #3010/#3011). Also in #3030's epic body: "Return to Io" auto-advances before it can be tapped; Niko has no introduction; old controls stay stacked.

Deferred: new districts and 3D scenes, Episode 3, four weekly drops, Mara Vell as a speaking character.

## Planning checkpoint — 2026-11-21 (history)

Authority: `docs/flagship/BRIEF.md` § "Active milestone: M6 — Episode 2 opens: the door decides the job" and § "After M6: who closes a milestone and names the next". The active milestone is the open epic **#2893**. M4 closed 2026-11-14 and M5 closed 2026-11-19 (brief; not re-certified here).

### M6 — ACTIVE. Deadline: 2026-12-10 · Days remaining: **19** as of 2026-11-21

Outcome (brief, verbatim): "a phone player who has reached an Episode 1 end screen sees one new control, "Begin Episode 2", in that session or a later one. Tapping it returns them to the Night Post, where Io offers a first job that exists only because of what they did at the Unlit Door".

Founder bar (brief, verbatim): "**M6 metric: the door decides the job.** The three stored door choices reach three different first jobs on the served page: different visible job names, different controls and different stored delivery ids, not one job with three captions."

Definition of done: (1) a served-page Playwright spec at 390×844 drives boot → Episode 1 end screen → "Begin Episode 2" → door-decided job → Niko → Episode 2 Act I end card by taps on visible controls only, reaches all three jobs and both stored routes, restores the end card in a fresh context, green in `aftersign` shards and post-deploy `served-replay`; (2) blind AI-stranger closeout answers "What job were you offered when you came back, and what did Niko know about you?" with no false memory, verbatim in the devlog.

Board reality (open issues, 2026-11-21): #2893 (epic), #2926 (Niko), #2927 (Act I end card), #2080. Per #2926's body, #2894, #2895 and #2917 (door-decided job: `aftersign/src/episodeTwoJobs.js`, `aftersign/e2e/door-decided-jobs.spec.ts`) are closed — not re-read this chunk.

#### M6-E1 (#2893) — a phone player begins Episode 2, gets a door-decided job, meets Niko, and reaches the Act I end card by taps

| Order | Player outcome | Issue | LoE | Status |
| --- | --- | --- | --- | --- |
| 0 Gate | PLAYTEST/INTEGRATION: taps-only boot → Episode 1 end → "Begin Episode 2" → job (×3 door choices) → Niko (×2 routes) → Act I end card; visible text asserted at each dialogue change; fresh-context restore | #2929 | M | OPEN P1, filed 2026-11-21. Blocked by #2927. Extends the tap/beat/deliverOffered/playToDoor helpers in `aftersign/e2e/door-decided-jobs.spec.ts` (that spec stops at job accept). Green on deployed by **2026-12-05**. |
| 1–2 | "Begin Episode 2" + door-decided first job | #2894, #2895, #2917 | M | CLOSED (per #2926). |
| 3 **NOW** | Niko names the stored Episode 1 route and offers a shortcut; answer stored | #2926 | L label | OPEN P1. Build rough first; research/spec docs must not stall it. **Cut by 2026-11-30**: if it hasn't merged by then, apply cut-list item 1 (the answer is stored, nothing else changes). |
| 4 | Act I end card states job carried + answer to Niko; restores in a fresh context | #2927 | M | OPEN P1. Blocked by #2926. **Cut by 2026-12-05**: if it hasn't merged by then, apply cut-list item 2 (plain-text card). |
| 5 | Closeout: blind AI-stranger playtest on deployed revision | — (Meta-Moderator) | S | After the gate is green. |

Milestone/Epic header lines: in the #2929 body; posted as comments on #2926 and #2927 (2026-11-21). Harness-only stories: 1 of 4 (#2929 is the gate, and it consumes the served surface).

Time-first sequencing (19 days): gate story filed **2026-11-21** (#2929); #2926 wired rough by **2026-11-28** (W48); #2927 by **2026-12-03**; gate green on deployed by **2026-12-05**; closeout playtest by **2026-12-07**, leaving 12-08/10 for false-memory P1s. Cut list, in order: (1) Niko's shortcut changes nothing mechanically beyond being stored; (2) the Act I end card is plain text, no art; (3) playtest #7 carry-over polish (Io paragraph split, door-choice descriptions) — except anything that is a false memory. Never cut below three door-decided jobs and both Niko route lines, and never move the date.

Drift (serves no M6-E1 outcome; the operator decides): #2080 (audit tracking, operator lane).

## Planning checkpoint — 2026-11-14 (history; superseded by 2026-11-21)

### M4 — ACTIVE. Deadline: 2026-11-19 · Days remaining: **5** as of 2026-11-14

Outcome unchanged (brief, verbatim): "after the vigil, a phone player carries the red tag to Saint Orra, hears what Orra needs, carries a name to Maud at the Bell Archive, and sees the bell ring for the name they chose. Then they can retell what happened and why."

Board reality (open issues, 2026-11-14): only #2804, #2587 (epic), #2080. The 11-07 gate #2705 is no longer open. The closeout playtest (story 3 below) has started: blind AI-stranger playtest #3 on deployed `67798e9` (2026-11-13) **failed**, and filed #2804 (P1).

What #2804 found: after the second delivery, Io's return card offers "Carry the name to the Bell Archive" before the player has met Saint Orra or been given a name. Orra is only an optional "SAINT ORRA'S VIGIL" row the player can skip. Maud's names ("Mara Vell", "Orra Bell") show up for the first time on her buttons, so the stranger called the bell answer "a blind guess". The automated gate passes because it taps the Orra row on purpose, and a stranger doesn't. Reachable is not the same as led-to: the beats exist, but the path through them isn't enforced.

#### M4-E1 (#2587) — story map as of 2026-11-14

| Order | Player outcome | Issue | LoE | Status |
| --- | --- | --- | --- | --- |
| 0 Gate | Taps-only boot → Episode 1 ending → red tag → Orra → Maud → bell, two records, two endings, fresh-context restore | #2705 | M | CLOSED 2026-11-08 (`aftersign/e2e/m4-act-two.playtest.spec.ts`). It passed, but per #2804 it reaches Orra by tapping the optional vigil row on purpose, so it does not prove a stranger is led there. **Superseded as the stranger-path gate by #2804's spec.** When #2804 forces the Orra beat, its PR must update `m4-act-two.playtest.spec.ts` to follow the led path (no optional-row tap) and keep it green boot → bell. That keeps the M4 PLAYTEST story honest without filing a new issue. |
| 1 | Orra recalls the player's real first tap | #2597, #2676 | M | CLOSED. |
| 2 | Maud's archive rings lit/dark by name × memory | #2598, #2652, #2690–#2694 | M | CLOSED. |
| 3a **NOW** | A fresh player is **led** to Saint Orra before the archive. Orra's line says what she needs and names the name. The archive control and the name buttons only appear after that line has been visible, and never without the red tag | #2804 | M | OPEN P1. Blocks closeout. Its acceptance already includes a taps-only 390×844 served spec, so it is its own integration proof. |
| 3b | Closeout: blind AI-stranger playtest #4 on the deployed revision answers "What did the bell ring, and why?" and ties it to an action. No false memory. Verbatim in devlog | — (operator) | S | Re-run once #2804 is deployed. |

Time-first sequencing (5 days): #2804 merged and deployed by **2026-11-16**. Stranger playtest #4 by **2026-11-17**. 11-18/19 are reserved for P1 false-memory or gating fixes that the playtest finds. Cut list, in order: (1) skip polish on Orra's line and keep plain copy; (2) Maud's choice falls back to two options (the name Orra gave vs. one other) if three can't be motivated on screen; (3) the vigil row folds into the forced Orra beat. Never cut below two reachable Act II endings, and never move the date.

Drift (serves no M4-E1 outcome; the operator decides): #2080 (audit tracking, operator lane). #2703 and #2646 from 11-07 are no longer on the open board.

## Planning checkpoint — 2026-11-07 (history; superseded by 2026-11-14)

### M4 — ACTIVE (unchanged outcome). Deadline: 2026-11-19 · Days remaining: **12** as of 2026-11-07

Reality since 10-31: the Act II build chain merged and closed (#2597, #2598, #2605 no longer open; #2676, #2673, #2690–#2694, #2699 closed; deployed-spec failure #2696 fixed by pinning `?player=` across contexts). On main, `aftersign/e2e/maud-bell-archive.playtest.spec.ts` (#2652) reaches both Act II endings (`maud-bell-archive-lit` / `-dark`) by phone taps via Io → Orra payback → `data-maud-name-choice`, and restores each in a fresh context.

Gap: that spec asserts beat/ending attributes, not visible dialogue; both cases share one first-tap path, so Orra's recall of the *real* first tap is unproven per record; and it does not assert the Episode 1 ending card or red-tag control. The brief's definition of done #1 is therefore not yet met.

#### M4-E1 (#2587) — story map as of 2026-11-07

| Order | Player outcome | Issue | LoE | Status |
| --- | --- | --- | --- | --- |
| 0 Gate | PLAYTEST/INTEGRATION: taps-only boot → Episode 1 ending → red tag → Orra recall (differs per first tap) → Maud → bell; two records, two endings; visible text asserted at each dialogue change; fresh-context restore; green on game.oodim.com | #2705 | M | OPEN, filed 2026-11-07. Replaces #2605. |
| 1 | Orra recalls the player's real first tap | #2597, #2676 | M | CLOSED (merged). Verified only by #2705. |
| 2 | Maud's Bell Archive rings lit/dark by name × memory | #2598, #2652, #2690–#2694 | M | CLOSED (merged). |
| 3 | Closeout: blind AI-stranger playtest on the deployed revision answers "What did the bell ring, and why?"; no false memory | — (operator) | S | NEXT after #2705 green. |

Harness-only stories: 1 of 4 (#2705 is tests-only, but it is the gate that consumes the shipped surface, not an unconsumed contract).

Time-first sequencing (12 days): #2705 green on deployed by **2026-11-12**; any served gap it exposes fixed by **2026-11-15** (cut: drop dialogue polish, keep two endings); closeout playtest by **2026-11-17**; 11-18/19 reserved for false-memory P1 fixes. No new Act II features before closeout.

Drift (serve no M4-E1 outcome; operator disposes): #2703 (Io offer-copy refactor), #2646 (client → player-memory DO — persistence architecture, localStorage restore already passes M4), #2080 (operator audit).

## Planning checkpoint — 2026-10-31 (history)

Authority: `docs/flagship/BRIEF.md` § "Active milestone: M4 — Act II, the red tag reaches Saint Orra" (operator decision under founder delegation, 2026-10-30). This plan quotes the brief and does not restate its bar.

### M3 — Episode 1: CLOSED 2026-10-30

Deadline: 2026-11-05 (binding). Closed six days early per the brief: `main-e2e` green on `e03b9b7` including `aftersign/e2e/episode-one-ending-served.spec.ts`, and blind AI-stranger playtest #4 passed (`docs/flagship/devlog.md`). The provisional 10-25 date in the checkpoints below is retired.

### M4 — ACTIVE: after the vigil, a phone player carries the red tag to Saint Orra, carries a name to Maud at the Bell Archive, and sees the bell ring for the name they chose

Deadline: 2026-11-19 (binding; sprints W45–W47)

Days remaining: **19** as of 2026-10-31.

Founder bar, verbatim (brief):

> **M4 metric: memory decides what the bell rings.** Saint Orra and Maud react to
> facts the game already stores, and two different memory records reach two
> different Act II endings on the served page

Definition of done (from the brief's acceptance, played not driven):
1. **Automated:** a served-page Playwright spec at 390×844 drives boot → Episode 1 ending → red tag to Orra → name to Maud → bell, by taps on visible controls only; reaches both Act II endings from two memory records; restores the ending in a fresh browser context; green in `main-e2e` on the closeout revision.
2. **Closeout:** blind AI-stranger playtest on the deployed revision answers *"What did the bell ring, and why?"* naming the outcome and tying it to their action. No false memory from Io, Orra, Maud or the ending cards (P1, blocks closeout). Verbatim in the devlog.

LoE budget: one epic (#2587), 3–4 S/M build stories. One scene, existing cast; Maud appears only at the Bell Archive. Cut list if the date nears: drop ending-card art/sound polish first, then reduce Maud's archive to a two-option name choice. Never cut below two reachable Act II endings.

#### M4-E1 (#2587) — a phone player reaches a memory-decided Act II bell ending by taps on the served page

Deadline: 2026-11-19 · Days remaining: 19

Acceptance: the six EARS criteria in #2587 (red-tag control after the Episode 1 ending; Orra line matching the real first tap; bell + Act II ending card from archive choice × memory; same ending in a fresh context; no false memory; served Act II spec green in `main-e2e`).

| Order | Player outcome | Issue | LoE | Status |
| --- | --- | --- | --- | --- |
| 0 Gate | A phone player plays boot → Episode 1 ending → Orra → Maud → bell by taps; two records reach the two Act II endings; fresh-context restore. INTEGRATION + PLAYTEST | #2605 | M | OPEN. Filed 2026-10-31. Must stay green before closeout. |
| 1 | A player carries the red tag to Saint Orra and hears Orra recall their real first tap | #2597 | M | OPEN. Research task #2599 is parked in human custody. |
| 2 | A player carries a name to Maud at the Bell Archive and sees the bell ring with a lit or dark district light | #2598 | M | OPEN. Research task #2600 is parked in human custody. Depends on #2597. |

Harness-only stories: 0 of 3 (#2605 is integration, not harness-only: it wires stubs to the served surface if #2597/#2598 aren't complete).

Header lines were posted as comments on #2597 and #2598 on 2026-10-31. #2605 carries them in its body.

Time-first sequencing (19 days): #2597 rough-and-wired by **2026-11-07** (W45); #2598 by **2026-11-13** (W46); the gate spec green on main by **2026-11-15**; closeout playtest by **2026-11-17**, leaving two days for false-memory fixes. Research/spec docs for #2597/#2598 must not stall build: if #2599/#2600 are still parked on 11-03, build from `docs/flagship/concept.md` Act II directly.

Carry-over #2583 / #2584 (P2): not on the open board as of 2026-10-31.

Story metadata header for M4-E1 issues:

```text
Milestone: M4 — after the vigil, a phone player carries the red tag to Orra and a name to Maud, and sees the bell ring for the name they chose
Epic: M4-E1 (#2587) — a phone player reaches a memory-decided Act II bell ending by taps on the served page
Deadline: 2026-11-19 · Days remaining: <n> as of <date>
```

### Drift (open board, 2026-10-31)

- **#2601**: review-approval check hangs. Pipeline/operator lane, no player outcome.
- **#2570**: restore a trustworthy current-main E2E release gate. Infrastructure. The brief puts it in the operator lane, but M4 closeout needs a green `main-e2e`, so it blocks closeout indirectly.
- **#2080**: audit tracking. Operator lane.
- **#2599 / #2600**: not drift. Research tasks for #2597 / #2598, parked in human custody.

## Planning checkpoint — 2026-10-24 (history; superseded by 2026-10-31)

Active milestone: **M3 — Episode 1: a phone player finishes a full Episode 1 arc that memory shapes, and can retell how it ended.**

Deadline: 2026-10-25 (**still PROVISIONAL**. `docs/flagship/BRIEF.md` still has no M3 date. Operator/founder: confirm it or replace it.)

Days remaining: **1** as of 2026-10-24.

### Board reality (2026-10-24)

- **M3-E1 implementation is wired.** #2259, #2260 and #2261 are closed. `aftersign/src/episodeOneEnding.js` serves `ending-bell-true` (sealed packet + carried red tag) and `ending-light-out` (packet opened).
- **The integration spec exists and is taps-only.** `aftersign/e2e/episode-one-ending-served.spec.ts` drives the page at 390×844 with button `.click()` on visible elements. Its guard forbids any `window.__game.input.*` reference in served specs. It reaches both endings, checks a durable restore in a fresh context, and asserts that the two endings diverge and that the opened-packet path never cites the red tag.
- **Closeout is NOT done.** `docs/flagship/devlog.md` has no M3 / ending / stranger playtest entry. M3 is done only when a blind playtest on the deployed revision retells the ending and states no false memory, recorded verbatim.
- Recent closes: P1 false-memory and save-500 fixes (#2436, #2437), third-NPC red-tag ack (#2445), and #2441, #2442, #2446, #2452, #2458, #2463.

### Time-first sequencing (1 day left: no new scope)

1. **Run the M3 closeout playtest by 2026-10-25.** A blind AI-stranger plays the deployed revision on a phone viewport, then retells which ending they reached and why, with no false memory. Record the transcript verbatim in `docs/flagship/devlog.md`. #2071 (human device pass) outranks it if a human can play in time.
2. **Merge nothing new to the hot path before closeout.** Only P0/P1 fixes for regressions the playtest finds.
3. **After closeout:** the operator/founder sets M4 and its date in BRIEF.md. No stories are filed for M4 until then.

### Drift (open board, 2026-10-24)

- **#2464–#2467**: aftersign source-ownership migration, CI and docs refactor. Serves no M3 outcome, and it touches the served path the day before the deadline. Hold until after closeout.
- **#2447 / #2448**: third-NPC wiring and its test. This is new character scope, which the brief defers until the loop ships. It is not part of M3-E1. Hold.
- **#2080**: audit tracking. Operator lane.
- **#2071**: not drift. It is the human closeout vehicle for M3.

## Planning checkpoint — 2026-10-17 (history; superseded by 2026-10-24)

Active milestone: **M3 — Episode 1: a phone player finishes a full Episode 1 arc that memory shapes, and can retell how it ended.**

Deadline: 2026-10-25 (**still PROVISIONAL**. `docs/flagship/BRIEF.md`, re-read 2026-10-17, still has no M3 date. Operator/founder: confirm or replace it.)

Days remaining: **8** as of 2026-10-17.

### Board reality (2026-10-17)

- Open M3-E1 stories: **#2259** (INTEGRATION + PLAYTEST), **#2260** (Saint Orra's mechanical payback), **#2261** (ending beats A/B). All three are still open, a week after filing. No M3-E1 story has closed.
- #2258 (red-tag prereq) is no longer on the open board. Its closure evidence has not been re-read this chunk.
- Recent closes are e2e-red fixes (#2341, #2347), a reload-restore live-verify (#2336), and P3 docs/test work (#2330, #2331). None of them moves the M3 metric.
- A grep of `aftersign/main.js` for `ending`, `episode-1` and `district light` finds nothing. **No Episode 1 ending is wired on the served page yet.**

### Time-first sequencing (8 days left: cut scope, never the date)

1. **#2261 first, rough.** Wire ending A and ending B into `aftersign/main.js` as visible ending cards that taps can reach. Use plain copy and no new art or sound polish. The two endings are the floor and also the ceiling.
2. **#2259 immediately after.** Run the taps-only 390×844 spec from boot to the ending, with two seeded records reaching the two endings. The epic is done when this passes on the deployed page.
3. **#2260 is cuttable.** If it hasn't merged by **2026-10-21** (4 days left), reduce it to a single gate: the red-tag outcome hides or shows ONE tappable route or job. The ending must not wait on it. M3 definition-of-done point 2 then holds at its minimum.
4. **Closeout by 2026-10-24.** A blind AI-stranger playtest on the deployed revision retells the ending and states no false memory, recorded verbatim in the devlog. #2071 (human) outranks it.

### Freeze on the hot file

The three open P3 L refactors **#2305 → #2306 → #2307** split `aftersign/main.js`, which is the file #2261 has to wire into. With 8 days left, landing them before #2261 merges risks merge churn on the demo path. They serve no M3 outcome. Recommendation to the operator: hold them until #2261 and #2259 have merged. They are not closed here.

### Drift (open board, 2026-10-17)

- **#2305, #2306, #2307**: main.js decomposition (P3 refactor). Serves no epic, and it collides with #2261's file. Hold.
- **#2080**: audit tracking. Operator lane.
- **#2071**: not drift. It is the standing human-outranks-AI closeout vehicle for M3.

## Planning checkpoint — 2026-10-10 (history; superseded by 2026-10-17)

Source: `docs/flagship/BRIEF.md` § "M-LOOP closeout rules" and § "M-LOOP: CLOSED 2026-10-05 PT".

### M2 (M-LOOP) — CLOSED 2026-10-05

Deadline: 2026-10-11 (binding, set by operator under founder delegation; the earlier 2026-09-05 date is retired)

Status: **DONE**, six days before the deadline. The brief records that blind AI-stranger playtest #4 passed the replay bar on deployed `64a633c`, and that the automated divergence gate passed on 10-04. The record is in `docs/flagship/devlog.md`. This plan quotes the brief's closeout and does not re-certify it. The "-21/-28 days overdue" lines below are history: they counted against the retired date.

Carry-over named by the brief: #2192 (red tag promised to Saint Orra), #2193 (phone layout), #2194 (first-player UX). None of them is on the open board as of 2026-10-10. The #2240 → #2241/#2242/#2243/#2245/#2248 decomposition of #2192 is closed. #2193 and #2194 still need closure evidence, which chunk 2 will check.

Standing rules carried forward: a false memory is a P1 on any milestone; every closeout is verified on the deployed page (blind AI stranger at 390×844 by default; a real human answer outranks it, #2071).

### M3 — ACTIVE (proposed): Episode 1 — a phone player finishes a full Episode 1 arc that memory shapes, and can retell how it ended

Deadline: 2026-10-25 (**PROVISIONAL**. The brief has no M3 date, so this is a planner estimate of two weeks, in line with M-LOOP's closeout cadence. Operator/founder: confirm or replace it. Do not treat it as binding until confirmed.)

Days remaining: **15** as of 2026-10-10.

Why this milestone comes next: the brief's Order of Work, step 3, is "**Episode 1** — an ordered, converging backlog, gameplay-gated, shipped." The slice (step 2) and the loop are done. `docs/flagship/concept.md` already authors "Core locations for Episode 1" and Saint Orra as "moral pressure point for Episode 1".

Definition of done (falsifiable, played):
1. On https://game.oodim.com/aftersign, a phone player at 390×844 uses visible taps only to go from boot through the existing loop rounds into an Episode 1 **ending beat**. That beat must be visible and must not exist on the page today. It must be reached because of what the player's memory record holds, and at least two records must reach distinguishably different ending states.
2. Saint Orra pays a memory back **mechanically** (a price, an open or closed route, or a job), not just in dialogue. This uses the brief's existing "no new NPCs before both existing ones pay memories back mechanically" rule.
3. PLAYTEST: one taps-only phone-viewport spec plays from boot to the Episode 1 ending and asserts each visible dialogue change. `window.__game` is assert-only.
4. Closeout: a blind AI-stranger playtest on the deployed revision retells the ending beat and states no false memory. The run is recorded verbatim in the devlog.

LoE budget: one epic and 4–6 S/M stories. One scene and the existing cast. If the date approaches, cut ending variety down to two endings before cutting the date.

#### M3-E1 — A phone player reaches an Episode 1 ending their memory record chose, by taps

Deadline: 2026-10-25 (provisional) · Days remaining: 15

Acceptance: points 1–3 of the M3 definition of done, on the served page. INTEGRATION + PLAYTEST story: **#2259** (filed first, 2026-10-10).

Story map (sourced from `docs/flagship/concept.md` Act II/III end beats and Saint Orra's need; `vertical-slice-script.md` read 2026-10-10, and it has no post-scene-8 beats):

| Order | Player outcome | Issue | LoE | Status |
| --- | --- | --- | --- | --- |
| 0 Prereq | A phone player who promised the red tag to Saint Orra is actually served the red tag in round 2 | #2258 | M | OPEN P1 regression (live-verify). Blocks #2260/#2259. |
| 1 Gate | A phone player plays boot → Episode 1 ending by taps; two seeded records reach different endings | #2259 | M | OPEN. INTEGRATION + PLAYTEST. Epic done when this passes on the deployed page. |
| 2 | A phone player's red-tag outcome makes Saint Orra open or close a visible, tappable route | #2260 | M | OPEN. Mechanical payback (brief rule). |
| 3 | A phone player reaches ending A (bell rings true) or B (wrong name, district light goes out), wired in `aftersign/main.js` | #2261 | M | OPEN. Two endings: floor and ceiling. |

Harness-only stories: 0 of 4.

Script check (2026-10-10, chunk 3): `docs/flagship/vertical-slice-script.md` stops at scene 8 (Return-tone choice). **No ending beats exist on paper.** #2261 writes them under Io's voice lock. Io's closing line must quote the persisted sentence "The blue seal came back whole." or "…broken." The script also gives two different sealed recognition lines: scene 7 says "You came back… two facts to trust", while its Acceptance checks say "You made it back… two reasons to trust you". The script owner needs to reconcile them. #2259 asserts whatever the page renders. These notes are posted on #2261.

M2 carry-over, now verified: **#2193** (phone layout: duplicate lines, mid-word wraps, right-edge strip) closed 2026-10-07. **#2194** (first-player UX: selected state, jargon, no round-over beat) closed 2026-10-06. Neither is an M3 regression. If they come back, the #2259 playtest at 390×844 is where they'll show.

Closeout vehicle: blind AI-stranger playtest on the deployed revision, with the retell recorded verbatim in `docs/flagship/devlog.md`. #2071 (human device pass) outranks it. No separate retell-prompt story was filed. The ending card from #2261 is the retell anchor, and the story count stays at 4 within the 4–6 budget.

Story metadata header for M3-E1 issues:

```text
Milestone: M3 — a phone player finishes an Episode 1 arc that memory shapes, and can retell how it ended
Epic: M3-E1 — a phone player reaches a memory-chosen Episode 1 ending by taps on the served page
Deadline: 2026-10-25 (provisional) · Days remaining: <n> as of <date>
```

### Drift (open board, 2026-10-10)

- **#2255**: a P3 refactor (redTagRouteRiskActionLabel duplication). It is maintenance and serves no M3 outcome. Keep it under the DoD ration.
- **#2080**: audit tracking. Operator lane.
- **#2071**: human device pass. Not drift: it is the standing human-outranks-AI closeout vehicle. Map it to M3 closeout. Recording standard: `docs/flagship/aftersign-physical-touch-repro-gate.md` (scoped to #2071; does **not** gate served-page interaction fixes).

---

Planning checkpoint (historical): **2026-09-26**. Authority: `docs/flagship/BRIEF.md`. M2 / M2-E1 are planning aliases for M-LOOP / M-LOOP-E1, not code-renaming work. Exactly one milestone and one epic are active.

**Planning status: acceptance reconciliation incomplete.** This revision corrects stale issue states and records the inspected boundary of PR #1934; it does not certify deployed acceptance or implement a fix. Refs #1818, #1819, #1827. No issue is closed by this document.

## Milestones

### M1 — A phone player continues past Io's recognition into a tone response and the next job

Deadline: 2026-08-22

Status: historical completion reported by the previous plan; not re-certified this cycle. Former M-CONTINUE.

Definition of done: on the deployed phone surface, a player reaches the return-tone choice and next-job handoff after recognition through visible taps, with each visible dialogue transition asserted. Historical PLAYTEST: #1216 and `aftersign/e2e/m-continue-phone-tap-playtest.spec.ts`, as recorded by the previous plan, not rerun here.

LoE budget: historical one-epic delivery; **zero new stories authorized**. Only regressions blocking M2 enter current execution.

### M2 — A phone player completes two delivery rounds and can name what memory lets them do differently next round

Deadline: 2026-09-05

Status: **ACTIVE — acceptance unverified**. Historical alias: M-LOOP.

**Days remaining: -21 as of 2026-09-26 (21 days overdue against the existing planning target).** September 5 is not a founder-confirmed M-LOOP deadline. The brief read this chunk supplies dated August milestones but no M-LOOP deadline. Founder action required: confirm the binding M-LOOP date. Do not silently roll the target forward or present September 5 as founder-authorized.

Founder bar, verbatim from the current brief:

> **M-LOOP metric: divergence.** Two save-states with different memory
> records MUST produce different AVAILABLE ACTIONS on the served page —
> different job offers, prices, or open routes; dialogue-only differences
> score zero.

> **Acceptance (played, not driven):** a Playwright phone-viewport spec
> seeds **two durable memory records**, serves each record through **two
> consecutive rounds**, and taps the rendered page to play them. The records
> pass only when they expose different visible, tappable actions on the served
> page — element/action-level evidence, not merely different copy or a
> different state-machine value. The standing playtest spec is extended to
> complete both consecutive rounds by those player-driven taps.

> **Definition of DONE for the milestone:** a stranger finishes round one
> and can answer "what will you do differently next round?" — the retell
> bar upgraded to a replay bar. (Human playtest evidence; not CI-able —
> recorded in the devlog per run.)

Definition of done:

1. Prepare two divergent durable memory saves before play. **Each save completes two consecutive rounds**, without reseeding between its rounds. Each round includes taking a job, real route traversal with a risk choice, delivery/answer, and return/payback.
2. Compare available action identity or enabled state across the saves on the served page. Different labels, copy, or internal state alone do not satisfy mechanical divergence. The differing action must be visible, enabled, and selectable.
3. The standing phone PLAYTEST goes from boot through completion of round two, asserting every visible dialogue transition. Reaching the second offer is not completion.
4. Use a 390×844 touch/mobile viewport and pointer taps on visible controls. `window.__game` is assert-only; no harness input, evaluated DOM clicks, hidden controls, or forced clicks may cause player actions. Preserve recognition, tone response, and next-job handoff. Verify durable memory across the acceptance run's reload boundary.
5. The integration closeout record must link deployed URL and revision, non-skipped executed test counts, run URL, trace/video artifacts, and a dated stranger's unprompted replay answer in the public devlog. These artifacts and human evidence remain **unverified**, not presumed absent.

LoE budget: **one epic; five existing story identities**. Authorize no speculative new implementation. Any demonstrated remaining gap must be bounded to S/M (1–3 verified files), integration first. #1819 is closed with an L label; closure does not resolve its acceptance or establish a smaller execution scope.

Time-first cuts: defer polish, extra payback channels, new characters/maps, and recognition depth. Prioritize the shortest path to two playable rounds and one mechanically divergent selectable action. Do not cut the divergence or two-round bar to erase the missed target. No additional standalone harness story is authorized.

## Active milestone's epics

### M2-E1 — A phone player completes the deployed loop by taps and acts on memory-driven payback

Deadline: 2026-09-05

Days remaining: **-21**, as of 2026-09-26; provisional planning target, founder confirmation required.

Status: **ACTIVE — integration acceptance not yet verified**.

Acceptance criteria: every M2 step is reachable on https://game.oodim.com/aftersign by visible pointer taps; two divergent saves each complete two consecutive rounds; mechanically different controls can actually be selected; every visible dialogue change is asserted. Deployed artifacts and human replay evidence are required at closeout.

LoE: five mapped existing stories; remaining executable S/M scope unresolved. Reuse landed work before assigning repairs.

**INTEGRATION + PLAYTEST identity: #1819**, closed September 25. Its issue explicitly requires two complete rounds per memory record through rendered controls. Retain it as the acceptance reconciliation anchor, not as an open backlog item or a proven pass. Locate its actual full-round spec and execution evidence before filing an overlapping successor. If a residual gap is demonstrated, establish a bounded integration follow-up before implementation stories and cross-link #1819.

**Focused evidence: #1827**, closed September 23. Its issue asks for two-save rendered attributes/copy and repeat-load determinism, not two complete rounds. Its implementation and closure evidence have not yet been inspected this chunk.

**PR #1934 boundary:** the inspected added `aftersign/e2e/mloop-served-divergence-played.spec.ts` seeds fresh and completed saves through `/aftersign/save`, boots each at `packet-offered`, reads the rendered tray's memory attribute, and taps the first visible offered-job button. It compares memory labels and tapped offer IDs. It does not assert any post-tap progression, play either record through two rounds, assert dialogue transitions, or repeat-load a record for determinism. It is useful focused served-page coverage, not the full integration gate. Its presence does not establish whether another full-round spec exists.

## Story map — M2-E1

Deadline: 2026-09-05

Days remaining: **-21**, as of 2026-09-26.

Integration was established first. The immediate order is acceptance reconciliation, demonstrated minimum repair, then executed closeout—not additional component work. No new stories filed this chunk.

| Order | Player outcome | Issue | LoE | Status / boundary |
| --- | --- | --- | --- | --- |
| Gate first; verify now | A phone player completes two rounds from each divergent save, selects different actions, and can explain the next-round consequence | #1819 | L label; remaining S/M scope unverified | CLOSED September 25, directly read. Existing INTEGRATION + PLAYTEST identity. Full-round implementation, deployed run, and human replay evidence still need inspection. |
| Reuse | A phone player can select a memory-specific job action | #1535 | M, historical | CLOSED per prior plan; not re-certified this cycle. |
| Reuse | A phone player can read the offered route and risk across memory branches | #1551 | M, historical | CLOSED per prior plan; PR #1555 historically recorded as merged August 31. |
| Reconcile only if needed | A phone player can select a mechanically different available action after memory changes | #1818 | Historical L; residual scope unknown | Not on the current open board. Exact disposition not read this chunk; do not infer acceptance from absence. Reuse renderer work before assigning any repair. |
| Reuse focused evidence | A phone player loading either durable record sees a deterministic, selectable memory-specific job action | #1827 | M | CLOSED September 23, directly read. Inspect implementation/evidence before duplicating its focused coverage. Does not own full-round acceptance. |

This is a reconciled identity map, **not yet a fully sized executable backlog**. Closed stories are not queued work. Do not pad the count with duplicate coverage issues. Any newly demonstrated gap must name its integration consumer and served surface. At most one in four stories may be harness-only; no standalone harness work is authorized here.

Required top-of-body metadata for any newly filed active-epic story:

```text
Milestone: M2 — a phone player completes two delivery rounds and sees memory change available actions
Epic: M2-E1 — a phone player completes the deployed loop by taps and acts on memory-driven payback
Deadline: 2026-09-05
Days remaining: -21 (21 days overdue against provisional target), as of 2026-09-26
```

## Reconciliation and evidence ledger — 2026-09-26

### Directly inspected this chunk

- `read_pr_diff(1934)`: focused spec boundary described above. The diff also wires a memory-posture attribute into the offered tray and adds helper unit coverage. Static inspection is not an executed deployed result.
- `read_issue(1819)`: closed September 25; explicit two-record, two-round, visible-control phone acceptance; L label retained. No full-round spec path or execution artifact was supplied in the returned issue body.
- `read_issue(1827)`: closed September 23; focused rendered divergence and determinism scope. Its proposed `aftersign/e2e/two-save-tappable-divergence.spec.ts` path is an issue-described new file; a file at that path is now present on main, not verified as executed here. Closed status is not proof its acceptance ran.
- `read(docs/flagship/BRIEF.md)`: two complete rounds per record, action-level divergence, visible taps, and human replay remain required. The served-tray amendment adds a focused contract; it does not remove the full-round bar. No binding M-LOOP date found.
- `list_issues(state=open, limit=30)`: three open issues returned: #1950, #1920, #1825. The old seven-issue open-board snapshot is superseded.
- `read(aftersign/e2e/m-loop-e1-two-round-playtest.spec.ts)` — two cases. Case 1 plays a single fresh slot from `packet-offered` through delivery, recognition, return-tone, next-job, and back to a second `packet-offered`; it asserts the visible `#job-offer-*` id set changes from `[job-offer-job-safe-delivery]` to the `[job-offer-job-night-transfer, job-offer-job-signed-receipt]` set. This is a within-record two-round action-set divergence proof on rendered controls via `.tap()`, with `window.__game` read only for readiness and a fingerprint snapshot. It does not tap round 2's new offers, and it exercises one memory record, not two. Case 2, explicitly associated with #1819, opens two `?slot=` records, plays record B through one loop to its next-offer beat, and compares record B's rendered offer ids against record A's first-visit ids. It does not play record B's round 2 or tap record B's divergent controls. Both cases assert selected visible transitions (beat gates, recognition text, offer id sets) but do not assert every visible dialogue change enumerated in the M-LOOP bar.
- `read(apps/web/src/aftersign/aftersignLoopDivergencePlaytestSurface.test.ts)`: source-pattern guard that discovers root `aftersign/e2e` specs and confirms one satisfies `provesTwoPlayedRounds(source)` — a regex-and-count heuristic on completion-related text and `.tap()` syntax, not an execution trace. A passing source-pattern guard is presence of a candidate spec, not evidence that two rounds per record executed or that every dialogue transition was asserted on a deployed run.
- `grep` located sibling specs on main: `aftersign/e2e/m-loop-divergence.playtest.spec.ts`, `m-loop-two-round-divergence.playtest.spec.ts`, `m-loop-two-rounds-phone-playtest.spec.ts`, `mloop-served-divergence-played.spec.ts`, `two-save-tappable-divergence.spec.ts`. Their full bodies were not inspected this chunk; their presence does not establish per-record two-round execution or deployed pass.

### Deployed M-LOOP gate (pending first deploy)

The deploy workflow runs `aftersign/e2e/m-loop-two-round-divergence.playtest.spec.ts` against `https://game.oodim.com/aftersign/` after a Cloudflare deployment. The run uses the executed revision (`GITHUB_SHA`), records trace and video, uploads the `aftersign-m-loop-<SHA>` artifact, and posts its GitHub Actions URL plus the artifact anchor to #1819 on success. The first concrete run URL and executed non-skipped count will be recorded here by that successful workflow; they cannot be truthfully prefilled in a source change.

### Trusted previous-chunk evidence

PR #1934 merged September 25; its reviews describe focused served-page divergence coverage. This chunk inspected the diff rather than re-fetching that merge status. Deployed execution artifacts and human replay evidence were not verified by either chunk.

### Historical observations retained, not re-certified

The previous plan inspected `aftersign/e2e/job-offers-played.spec.ts` and recorded that it ended at the next offer, not completion of round two. It also recorded that offer-button callbacks alone did not prove round progression or persistence of the selected job. Those observations motivate reading the current owning spec/runtime if necessary; they are not a fresh claim that current gameplay is broken.

#1370 and #1552 remain historical integration/PLAYTEST identities to consult only if needed to locate the full-round spec and avoid duplication. Do not turn their uninspected disposition into new work.

## Reconciliation checkpoint — 2026-10-03 (supersedes the 2026-09-26 handoff below)

Active milestone: **M2 (M-LOOP)**. Deadline: 2026-09-05 (provisional; founder has still not confirmed a binding M-LOOP date in `docs/flagship/BRIEF.md`). **Days remaining: -28 as of 2026-10-03.** Founder action still required: confirm or replace the date. Do not roll it forward silently.

### What this chunk directly read

- `read(aftersign/e2e/m-loop-two-round-divergence.playtest.spec.ts)` — **this closes the CI-side gap the 09-26 handoff named.** It runs on a 390×844 `hasTouch`/`isMobile` viewport. It seeds two durable records (`fresh`, `completed`) via `PUT /aftersign/save/...` and reads each one back. It then asserts their rendered, enabled `#offeredJobs button[data-offered-job-id]` action-ID sets differ before either is played (`["job-safe-delivery"]` vs `["job-night-transfer","job-signed-receipt"]`). After that, **each record plays two consecutive rounds** by `.tap()` on visible controls. Each round goes offer → packet → `packet-choice` → deliver → `io-return-recognition`. Between rounds it taps the return-tone and next-job controls, does a same-slot `page.reload()` and checks memory, then completes round two (revision +1). `window.__game` is only read through `page.evaluate`; no `__game.input.*` call causes an action. Seeding goes over HTTP, which the bar allows ("seeds two durable memory records").
- `read(aftersign/e2e/m-loop-two-rounds-phone-playtest.spec.ts)` — a single fresh slot, tap-only, round 1 → second `packet-offered`, then a tap on a round-2 offer. Its divergence comparison reads `__game.getSnapshot().story.offeredJobs` (assert-only, allowed), but it does not complete round 2. This is supporting coverage, not the gate.
- `list_issues(open)`: #2097, #2080, #2071, #2064. The 09-26 board (#1950, #1920, #1825) is no longer open.

### Residual gaps against the verbatim founder bar (quoted in M2 above)

1. **Every visible dialogue change asserted.** The gate spec asserts beat stamps (`[data-beat-id]` visible) at each beat. It does not check rendered dialogue text per transition. This is a bounded S edit to the existing spec, not a new integration story. Defer it unless the founder rejects beat-stamp evidence.
2. **Deployed execution evidence.** No non-skipped run URL, revision, or trace against https://game.oodim.com/aftersign has been linked. → **#2064** (deployed save persistence on the production Worker, `agent-needs-human`) is the blocking prerequisite. A green local or preview run does not prove the production Worker persists saves.
3. **Human replay bar** ("a stranger finishes round one and can answer 'what will you do differently next round?'") is not CI-able. → **#2071** (human device pass, `agent-needs-human`) is the nearest existing vehicle. It has to record the stranger's replay answer in the devlog, not just confirm that controls work.

### Updated story map — M2-E1 (Deadline 2026-09-05, days remaining -28)

| Order | Player outcome | Issue / artifact | LoE | Status |
| --- | --- | --- | --- | --- |
| 1 Gate | Two divergent saves each complete two tapped rounds on the phone viewport | #1819 → `aftersign/e2e/m-loop-two-round-divergence.playtest.spec.ts` | S residual (dialogue-text asserts) | Spec present on main; matches the bar statically. A green deployed run is not yet linked. |
| 2 Deploy proof | A phone player's save survives on the production Worker | #2064 | L label, human | OPEN, needs a human. Blocks closeout. |
| 3 Human proof | A stranger plays on a real phone and names a next-round change | #2071 | S, human | OPEN, needs a human. Scope must include the replay question. |
| — | Reuse | #1535, #1551, #1818, #1827, PR #1934 | — | Closed or merged; supporting coverage only. |

**No new implementation stories are authorized.** The CI-side M2 gate exists. What's left is operating it on the deployed page plus a human pass. At -28 days, filing more component work would be the failure mode the brief names.

### Drift (open, serving no M2-E1 outcome)

- **#2097** — restore the architecture doc: documentation/contributor tooling with no player-visible M2 outcome. P3; keep it out of the M2 queue.
- **#2080** — audit tracking: operator lane, not product.

## Drift and operator disposition (2026-09-26 snapshot, superseded)

Board as of 2026-09-26: #1950, #1920, #1825. None of these is open as of 2026-10-03. No issues closed here.

- **#1825 — no product epic served:** pipeline/orderless-decomposition work, per trusted prior-chunk classification and current title. Keep in operator lane, not M2 player acceptance.
- **#1950 — provisional maintenance-only:** title requests dead-module removal and leftover wait-budget cleanup. No M2 outcome dependency established; read the body before final classification.
- **#1920 — possible supporting acceptance guardrail:** title requests protection against harness input hooks. Could support M2's played-not-driven bar, but is not itself the complete played outcome. Read the body before classifying as drift or mapping it.

## Exact remaining handoff

1. M2 / M2-E1 remains active at **-21 days remaining** against the provisional September 5 target; ask founder to confirm the binding date.
2. PR #1934's inspected played spec proves only seeded offer-tray divergence plus one tap per record, not complete rounds or post-tap effects.
3. `m-loop-e1-two-round-playtest.spec.ts` case 1 does play a within-record two-round action-set divergence; its #1819-associated case 2 stops at record B's next offer without playing record B's round 2 or tapping its divergent controls. The remaining acceptance gap is per-record two-round completion across two divergent records, not proof of any played round at all.
4. Exact next action: read `aftersign/e2e/m-loop-two-round-divergence.playtest.spec.ts`, `m-loop-two-rounds-phone-playtest.spec.ts`, and `m-loop-divergence.playtest.spec.ts` in full to determine whether any sibling spec already closes the two-record two-round gap before filing repair. Do not assume from filename.
5. Check two rounds for each durable record, every visible dialogue change (not only beat-gate and recognition-line samples), selectable divergence in record B, and absence of action-causing harness hooks.
6. #1827 is closed September 23; inspect its landed focused spec only as needed to avoid overlapping work and verify determinism coverage.
7. Retrieve deployed non-skipped execution artifacts and human replay evidence. Neither is verified; neither is declared absent.
8. Read #1950/#1920 bodies before final drift classification; #1825 remains operator work.
9. File only demonstrated bounded S/M gaps, integration first, with canonical metadata and current days remaining. Reuse existing identities/evidence. If the demonstrated gap is per-record round 2 in the #1819 case, the residual is a bounded S/M edit to that existing spec — not a new integration story.
10. Finish story-map sizing and artifact links. Do not mark M2 done from issue closure, merged components, tray attributes, source-pattern guards, or a single within-record two-round proof alone.
