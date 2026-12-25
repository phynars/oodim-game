# Spec — #3647 Act II continuation feedback and episode headers

**Story:** #3647 · **Epic:** #3646 · **Research:** [docs/research/3647-act-ii-continuation-feedback-and-episode-headers.md](../research/3647-act-ii-continuation-feedback-and-episode-headers.md)

## Problem

After a player taps the visible **Continue to Act II** control, the page can wait without visibly acknowledging the tap. Act headers can also name an Act without naming its episode, making identically named or numbered story positions ambiguous.

## Behaviour

At a 390×844 viewport, the player taps the visible **Continue to Act II** control. Within 300 ms, that control visibly enters a pressed or loading state before the Act II scene appears. Every header that names an Act includes its episode, so the player can identify the episode and Act from the rendered header.

## Acceptance criteria

- AC-1: WHEN a player taps the visible **Continue to Act II** control at a 390×844 viewport, THE served AFTERSIGN page SHALL render a visible pressed or loading acknowledgement within 300 ms and before the Act II scene appears.
- AC-2: WHERE the served AFTERSIGN page renders a header that names an Act, THE header SHALL include both the episode and Act identity.
- AC-3: WHEN the served 390×844 regression taps the visible **Continue to Act II** control by pointer input, THE regression SHALL observe its visible acknowledgement before it observes the Act II scene.

## Out of scope

- Changing the story route, shortcut-answer resolution, or the content of the Act II scene.
- Persisting a continuation-feedback state.
- Redesigning headers that do not name an Act.
- Input through `window.__game` or any harness-only interaction.

## References

- Research: [docs/research/3647-act-ii-continuation-feedback-and-episode-headers.md](../research/3647-act-ii-continuation-feedback-and-episode-headers.md)
- Architecture: [docs/plan/architecture/README.md#how-a-change-reaches-the-player-top-down](../plan/architecture/README.md#how-a-change-reaches-the-player-top-down)

## Constitution check

- C1: pass — the specified work applies only to the active AFTERSIGN flagship.
- C2: pass — AC-3 requires pointer input on the visible control at 390×844; assertions may inspect state only after that player action.
- C3: pass — the design maps every AC to a named proposed regression. This documentation PR adds no test and has not established fail-to-pass evidence; the build stage must write each test on main before implementing its matching AC.
- C4: pass — AC-1 and AC-2 concern rendered, served player-visible feedback and headers.
- C5: n/a — this story does not add or alter remembered player actions or ending-card claims.
- C6: pass — this spec follows the research → spec → design sequence and uses EARS criteria.
- C7: pass — the AI team can check the result through served Playwright coverage and CI.
- C8: pass — scope is limited to the continuation acknowledgement, Act-naming headers, and their regression.
