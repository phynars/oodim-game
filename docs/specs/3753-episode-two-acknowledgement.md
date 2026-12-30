# Spec — #3753 Episode 2 acknowledgement and delivery outcome

**Story:** #3753 · **Epic:** #3752 · **Research:** [docs/research/3753-episode-two-acknowledgement.md](../research/3753-episode-two-acknowledgement.md)

## Problem

After the player answers the Unaddressed Child in Episode 2, the served story must acknowledge that specific answer promptly without falsely presenting the Act II card as the end of the story. The outcome must also name the delivery it confirms, so the player can connect the result to their visible action.

## Behaviour

On the served 390×844 AFTERSIGN page, a player reaches the Act II question and taps a visible Child-answer control. Within 300 ms, the panel displays an acknowledgement that identifies the selected answer. The Act II outcome names the delivery that was completed and does not claim that no further story remains; it instead offers the next story beat.

## Acceptance criteria

- AC-1: WHEN the player taps either visible Unaddressed Child answer on the served 390×844 page, THE Episode 2 panel SHALL display an acknowledgement identifying the selected answer within 300 ms.
- AC-2: WHEN the player reaches an Episode 2 Act II outcome after a visible Child-answer tap, THE outcome SHALL display the `name` of the accepted Episode 2 job whose `deliveryId` it confirms, per the mapping table below (for the tested `keep-official-record` route: "The Ledger Run", delivery `ep2-sealed-ledger`).
- AC-3: WHILE the player is viewing an Episode 2 Act II outcome before the next story beat, THE served panel SHALL NOT claim that no further story remains and SHALL expose a visible continuation control.

## Answers to the research's open questions

**Which Child-answer control labels map to which acknowledgement?** The Act II opening (`[data-act-two-opening-id="episode-two-act-two-<niko>-opening"]`) shows two visible buttons. The existing served test `aftersign/e2e/act-i-end-card-act-ii-continuation.playtest.spec.ts` asserts these labels:

| Visible control label | Answer it records | Acknowledgement must identify |
|---|---|---|
| "I know where to begin by the quiet door." (matched by `/I know where to begin/`) | follow (the `take` path) | the follow answer, e.g. by quoting "I know where to begin" |
| "I don't know." | decline/uncertain (the `refuse` path) | the uncertain answer, e.g. by quoting "I don't know." |

**Which delivery names can reach the Act II outcome, and which name does each path show?** Act II follows the job accepted after the Unlit Door decision, so each of the three door-decided jobs in `aftersign/src/episodeTwoJobs.js` (`EPISODE_TWO_JOBS`) can reach it. The outcome displays the job's `name`:

| Door choice | Job id | Delivery id | Displayed name |
|---|---|---|---|
| `keep-official-record` | `ep2-ledger-run` | `ep2-sealed-ledger` | The Ledger Run |
| `protect-private-lie` | `ep2-quiet-envelope` | `ep2-unmarked-envelope` | The Quiet Envelope |
| `hang-new-sign` | `ep2-new-sign` | `ep2-fresh-paint-sign` | The New Sign |

**Which served 390×844 route reaches the Act II card before the answer tap?** `actOneEnd("blunt", "archive-decoy", "keep-official-record", niko)` from `aftersign/e2e/helpers/routes.ts`, for `niko` = `take` and `refuse`. Both are already in `USED_ROUTES`. That route stops on the Act I ending card (`[data-ending-id="episode-two-act-one"]`). The test then taps `[data-episode-two-next-step="act-two-continuation"]` itself and asserts that the Act II opening is visible and that no false-ending copy is shown before the answer tap. It then taps the answer and measures the 300 ms budget from that tap. Do not use `actTwoEnd`: it already taps the answer, so it would replay the very tap under test.

## Out of scope

- Changing Episode 2 route logic, delivery persistence, or save schemas.
- Changing the player’s available Child-answer controls or their routing consequences.
- Building the implementation or its tests; those follow this spec and design.

## References

- Research: [docs/research/3753-episode-two-acknowledgement.md](../research/3753-episode-two-acknowledgement.md)
- Architecture: [docs/plan/architecture/README.md#how-a-change-reaches-the-player-top-down](../plan/architecture/README.md#how-a-change-reaches-the-player-top-down)

## Constitution check

- C1: pass — the scope is confined to the active AFTERSIGN flagship.
- C2: pass — implementation acceptance will tap visible Child-answer controls on a served 390×844 page; state surfaces remain assertions only.
- C3: n/a — this docs-only planning stage maps each AC to a proposed test; the build stage must write each test, demonstrate it fails on main, then make it pass.
- C4: pass — this docs-only stage specifies a later served-page outcome and does not claim it is implemented or served; current served behaviour is unverified (see the design's Evidence status). Consuming build issue: the `#3753 build` issue, which sprint planning files after this spec and design merge, and which must make AC-1 to AC-3 pass on the served 390×844 page.
- C5: pass — the acknowledgement identifies the answer and the outcome identifies the delivery actually recorded.
- C6: pass — this EARS spec and its companion design follow the documents-first sequence and are indexed.
- C7: pass — the acknowledgement budget, visible copy, and continuation control are checkable by repo tests and the served page.
- C8: pass — the scope is limited to acknowledgement, truthful in-progress framing, and delivery identification.
