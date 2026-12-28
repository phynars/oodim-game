# Design — #3727 Episode 2 end-card choice labels

**Stage issue:** #3732 · **Story:** #3727 · **Spec:** [docs/specs/3727-episode-two-end-card-choice-labels.md](../specs/3727-episode-two-end-card-choice-labels.md) · **Architecture:** [docs/plan/architecture/README.md#client-components](../plan/architecture/README.md#client-components)

## Components

The build stage identifies the Episode 2 choice controls, their durable display-label fields, and the ending-card renderer. The renderer consumes the saved labels rather than deriving paraphrases from internal choice identifiers.

```mermaid
flowchart LR
  P[Player] --> C[Episode 2 visible choice controls]
  C --> G[main.js beat hub]
  G --> S[authoritative save]
  S --> R[Episode 2 ending-card renderer]
  R --> E[Visible end card]
```

## Flow

```mermaid
sequenceDiagram
  participant P as Player
  participant UI as Visible Episode 2 controls
  participant G as main.js
  participant S as Authoritative save
  participant E as End card
  P->>UI: tap first-door, follow-or-decline, and delivery labels
  UI->>G: submit selected visible labels
  G->>S: persist choice display labels and completion
  G->>E: render stored labels at Episode 2 end
  S-->>G: restore completed Episode 2 in fresh session
  G->>E: render the same stored labels
```

## Data

The build stage persists the exact visible display label for each first-door, follow-or-decline, and delivery decision with the completed Episode 2 save. The completed save remains authoritative across a fresh session. Internal identifiers may continue to select story behaviour, but they are not the source for ending-card paraphrases.

## Test map

The following are build-stage test plans. The named test file does not exist in this documentation-only change; no test has been written, run, or demonstrated to fail on `main`.

| AC | Planned test file | Planned test name | Required red-state evidence before implementation |
|---|---|---|---|
| AC-1 | `aftersign/e2e/episode-two-end-card-choice-labels.spec.ts` | `renders every tapped Episode 2 choice label on the ending card` | Run the new served-page test against `main` and record the observed missing or non-verbatim labels. |
| AC-2 | `aftersign/e2e/episode-two-end-card-choice-labels.spec.ts` | `renders the confident Act II label verbatim on the ending card` | Run the new served-page test against `main` and record the observed shortened or substituted confident-answer text. |
| AC-3 | `aftersign/e2e/episode-two-end-card-choice-labels.spec.ts` | `restores the same Episode 2 ending-card labels in a fresh session` | Run the new served-page test against `main` and record the observed restoration mismatch. |

The build-stage tests must drive the served 390×844 page by pointer tap on visible choice controls, then use `window.__game` only to assert state where needed; the player-visible end-card text must be asserted from the DOM.

## Consuming build issue and open questions

The `#3727 build` issue consumes this design. Sprint planning files it after stage #3732 closes, and story #3727 tracks it until then. The build stage owns resolving the research's open questions, and must resolve them before writing the AC tests:

| Open question | Owner | Resolution required |
|---|---|---|
| Which save fields hold the first-door, follow-or-decline and delivery display labels (existing fields or new ones) | `#3727 build` | Name the fields in the build PR and cover them with the AC-3 fresh-session test. |
| Exact visible button text for each choice, including the confident Act II answer | `#3727 build` | Read it from the rendered controls on the served page and assert it verbatim in AC-1 and AC-2. Do not copy it from internal identifiers. |

## Risks

- Exact label storage must not overwrite the first-door, follow-or-decline, or delivery label when later beats reuse internal choice identifiers.
- Legacy completed saves without display labels need an explicit product decision rather than an invented ending-card history.
