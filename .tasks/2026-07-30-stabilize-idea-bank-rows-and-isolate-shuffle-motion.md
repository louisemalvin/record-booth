# Stabilize Idea Bank rows and isolate shuffle motion

Keep this artifact compact. Prefer short bullets. Omit or mark `N/A` for fields that do not apply. Do not paste long chat transcripts or full visual artifacts here.

## Goal

Keep the Idea Bank frame the same size across reshuffles and remove the flying-border effect.

## Context

- Long prompts currently wrap and increase the card height.
- Horizontal shuffle animation currently transforms the full row, including its border.

## Decisions

- Keep prompt text to one visual line with overflow truncation as a narrow-screen fallback.
- Animate only unlocked prompt text.
- Keep row borders, numbers, lock controls, and the card frame stationary.
- Remove the animated amber sweep line.

## Acceptance Criteria

- Prompt rows and the Idea Bank frame do not change height during reshuffle.
- Long prompts remain one visual line.
- Only unlocked prompt text moves horizontally.
- No divider, row border, lock control, or sweep line flies during reshuffle.
- Locked prompts remain stationary and reduced motion still fades unlocked text.

## Implementation Plan

1. Constrain prompt text to one line without changing its accessible text.
2. Retarget shuffle animations from rows to prompt text.
3. Remove the animated sweep line and verify the focused behavior.

## Task Contract

- Scope: Idea Bank row sizing and shuffle animation selectors.
- Out of scope: Prompt content, lock behavior, timing, and card layout redesign.
- Files or areas likely to change: `src/renderer/index.css`; `RecordingPrompts.tsx` only if needed for accessible overflow.
- Interfaces or behavior contracts: Existing lock-aware selection and 400 ms shuffle timing remain.
- Risks and edge cases: Narrow viewports and reduced motion.
- Open questions: N/A.

## Verification Plan

- Focused runtime DOM and animation check.
- `npm run lint`
- `npm run typecheck`
- `npm test`
- `git diff --check`

## Status

Implemented and verified with fast checks.

## Handoff Notes

- Next exact step: User visually reviews the Idea Bank reshuffle.
- Files changed: `src/renderer/index.css`; this task artifact.
- Commands run: `work-context`; `task-init`; `task-ready`; `npm run lint`; `npm run typecheck`; `npm test`; `git diff --check`.
- Errors encountered: The optional renderer launch exited before the interaction check. Per user direction, no further runtime testing was performed.
- Verification evidence: CSS now constrains prompts to one line, targets animations at unlocked `p` elements, and contains no animated sweep. Lint, typecheck, whitespace checks, and 33 tests pass.
