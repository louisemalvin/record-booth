# Anchor and emphasize the Idea Bank trigger

Keep this artifact compact. Prefer short bullets. Omit or mark `N/A` for fields that do not apply. Do not paste long chat transcripts or full visual artifacts here.

## Goal

Make `Need an idea?` more discoverable and let the open Idea Bank replace it without moving when recording begins.

## Context

- The trigger currently remains visible above the open card.
- The Ready card sits below the trigger, then moves and resizes on the Recording screen.

## Decisions

- Give the collapsed trigger a subtle pulsing glow without positional movement.
- Hide the trigger while the Idea Bank is open; closing restores it.
- Anchor the trigger and card to the same top-right origin.
- Keep the open card geometry stable across Ready to Recording.
- Respect reduced-motion preferences.

## Acceptance Criteria

- The collapsed trigger is visually prominent and pulses without moving.
- Clicking it removes the trigger and opens the card at the same anchor.
- Starting recording does not move, resize, or replay the card entrance animation.
- Closing during Ready restores the trigger.
- Existing prompt, lock, and shuffle behavior remains unchanged.

## Implementation Plan

1. Render the trigger only while the card is collapsed.
2. Align Ready and Recording card geometry.
3. Add the glow pulse and reduced-motion handling.
4. Run fast lint and type checks.

## Task Contract

- Scope: Idea Bank trigger visibility, visual emphasis, and card positioning.
- Out of scope: Prompt content, lock behavior, and recording state logic.
- Files or areas likely to change: `RecordingPrompts.tsx`; `index.css`.
- Interfaces or behavior contracts: Existing reveal and close callbacks remain.
- Risks and edge cases: Ready to Recording remount and reduced motion.
- Open questions: N/A.

## Verification Plan

- `npm run lint`
- `npm run typecheck`
- `git diff --check`

## Status

Implemented and verified with fast checks.

## Handoff Notes

- Next exact step: User visually reviews the collapsed trigger, open card, and Ready to Recording transition.
- Files changed: `src/renderer/components/RecordingPrompts.tsx`; `src/renderer/index.css`; this task artifact.
- Commands run: `work-context`; `task-init`; `task-ready`; `npm run lint`; `npm run typecheck`; `git diff --check`.
- Errors encountered: N/A.
- Verification evidence: The trigger now renders only while collapsed. Ready and Recording cards share base and responsive top positions and widths; the read-only Recording card disables its entrance animation. The trigger uses a box-shadow-only pulse that is disabled for reduced motion. Lint, typecheck, and whitespace checks pass.
