# Add a shiny Idea Bank attention animation

Keep this artifact compact. Prefer short bullets. Omit or mark `N/A` for fields that do not apply. Do not paste long chat transcripts or full visual artifacts here.

## Goal

Make the collapsed `Need an idea?` trigger noticeably shiny and attention-grabbing without moving the button.

## Context

- The current box-shadow pulse is too subtle.
- Trigger visibility and card anchoring already behave correctly.

## Decisions

- Replace the glow pulse with a bright diagonal sheen across the button.
- Flash the sparkle icon with the same rhythm.
- Keep the button stationary and disable the effect for reduced motion.

## Acceptance Criteria

- A clearly visible shine repeatedly travels across the collapsed trigger.
- The sparkle icon brightens during the sweep.
- Opening, closing, anchoring, and reduced-motion behavior remain correct.

## Implementation Plan

1. Replace the pulse CSS with a clipped sheen pseudo-element.
2. Add synchronized sparkle animation and reduced-motion overrides.
3. Run fast checks.

## Task Contract

- Scope: `Need an idea?` trigger animation only.
- Out of scope: Card layout, prompts, and interaction logic.
- Files or areas likely to change: `src/renderer/index.css`.
- Interfaces or behavior contracts: N/A.
- Risks and edge cases: Readability while the sheen crosses the label.
- Open questions: N/A.

## Verification Plan

- `npm run lint`
- `npm run typecheck`
- `git diff --check`

## Status

Implemented and verified with fast checks.

## Handoff Notes

- Next exact step: User visually reviews the shine strength and rhythm.
- Files changed: `src/renderer/index.css`; this task artifact.
- Commands run: `work-context`; `task-init`; `task-ready`; `npm run lint`; `npm run typecheck`; `git diff --check`.
- Errors encountered: N/A.
- Verification evidence: The old box-shadow pulse is removed. A clipped white-gold pseudo-element sweeps across the button every 2.1 seconds while the sparkle icon brightens and rotates; both animations are disabled for reduced motion. Lint, typecheck, and whitespace checks pass.
