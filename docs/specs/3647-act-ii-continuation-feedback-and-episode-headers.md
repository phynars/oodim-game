# Spec — #3647 Act II continuation feedback and episode headers

**Story:** #3647 · **Epic:** #3646 · **Research:** [docs/research/3647-act-ii-continuation-feedback-and-episode-headers.md](../research/3647-act-ii-continuation-feedback-and-episode-headers.md)

## Problem

1. **No tap acknowledgement.** On main, `renderEpisodeTwoActOneEnding` (`aftersign/src/episodeTwoActOneEnding.js`) renders **Continue to Act II** as a plain `<button>`. Its click handler only calls `onContinue`. Nothing marks the control as pressed or loading, so the page can wait after a tap and show nothing.
2. **One Act header has no episode.** The Episode 1 Bell Archive ending card (`aftersign/src/maudBellArchive.js:80`) renders the header **"Act II — Bell Archive"** with no episode. It reads the same as Episode 2's Act II. Every other header that names an Act already carries its episode, so they are **not** defects:
   - `episodeTwoActOneEnding.js:294`: "Episode 2 — Act I"
   - `:208`: "Episode 2 — Act II"
   - `:144` and `:222`: "End of Episode 2, Act II"

## Behaviour

At a 390×844 viewport, the player taps the visible **Continue to Act II** control. Within 300 ms, and before the Act II scene appears, the control shows a loading state:

- Its label changes to **"Opening Act II…"**.
- It becomes `disabled` and `aria-busy="true"`.
- It carries `data-continuation-state="pending"`.

The Act II scene then renders as it does today.

The Episode 1 Bell Archive ending header reads **"Episode 1 — Act II — Bell Archive"**. This matches the "Episode N — Act X" form Episode 2 already uses. The "The Unlit Door" and "End of Episode 1" titles on the same card do not name an Act, so they are unchanged.

## Acceptance criteria

- AC-1: WHEN a player taps the visible **Continue to Act II** control at a 390×844 viewport, THE served AFTERSIGN page SHALL render the control with `data-continuation-state="pending"`, `aria-busy="true"` and the visible label "Opening Act II…" within 300 ms and before the Act II scene (`[data-continuation="episode-two-act-two-opening"]`) appears.
- AC-2: WHERE the served AFTERSIGN page renders the Episode 1 Bell Archive ending header (`.maud-bell-archive__ending h2`, which on main reads "Act II — Bell Archive"), THE header SHALL read "Episode 1 — Act II — Bell Archive". Every other rendered header that names an Act SHALL keep its existing episode-qualified text.
- AC-3: WHEN the served 390×844 regression taps the visible **Continue to Act II** control by pointer input, THE regression SHALL observe the AC-1 pending state before it observes the Act II scene, and SHALL fail on main.

## Answers to the research open questions

- **Pressed/loading copy and treatment:** the label "Opening Act II…" plus `disabled` and `aria-busy="true"`. The control keeps its existing 44 px minimum height, so the layout does not shift.
- **Which headers name an Act:** the five listed under Problem. Only `maudBellArchive.js:80` lacks the episode, and its new text is "Episode 1 — Act II — Bell Archive". The existing served assertions `toContainText("Act II — Bell Archive")` in `aftersign/e2e/maud-bell-archive-fresh-context.spec.ts` and `aftersign/e2e/durable-act-ii-ending.spec.ts` still hold, because the new text contains the old one.
- **Stable selector:** `button[data-episode-two-next-step="act-two-continuation"][data-continuation-state="pending"]` marks the feedback. `[data-continuation="episode-two-act-two-opening"]` marks the completed Act II scene.

## Out of scope

- Changing the story route, how the shortcut answer resolves, or the content of the Act II scene.
- Persisting a continuation-feedback state.
- Rewording headers that already include their episode, or headers that do not name an Act.
- Input through `window.__game` or any harness-only interaction.

## References

- Research: [docs/research/3647-act-ii-continuation-feedback-and-episode-headers.md](../research/3647-act-ii-continuation-feedback-and-episode-headers.md)
- Design: [docs/design/3647-act-ii-continuation-feedback-and-episode-headers.md](../design/3647-act-ii-continuation-feedback-and-episode-headers.md)
- Architecture: [docs/plan/architecture/README.md#how-a-change-reaches-the-player-top-down](../plan/architecture/README.md#how-a-change-reaches-the-player-top-down)

## Constitution check

- C1: pass. The work applies only to the active AFTERSIGN flagship.
- C2: pass. AC-3 requires pointer input on the visible control at 390×844. Assertions may inspect state only after that player action.
- C3: n/a for this docs-only PR. It adds no test and claims no fail-to-pass evidence. The design's test map names each regression and the code on main that makes it fail. The #3647 build stage must land each test red on main before the matching AC is implemented.
- C4: pass. Docs-only. The consuming work is the build stage of story #3647, which adds the AC-1/AC-3 continuation feedback and the AC-2 header fix to the served game, with their served regressions. #3647 can then be closed against this contract.
- C5: n/a. This story does not add or alter remembered player actions or ending-card claims. The Bell Archive ending keeps its outcome, light and recall lines; only its header text changes.
- C6: pass. This spec follows the research → spec → design sequence and uses EARS criteria.
- C7: pass. The AI team can check the result through served Playwright coverage and CI.
- C8: pass. Scope is limited to the continuation acknowledgement, the one unqualified Act header, and their regressions.
