# Unify Ready screen motion and attention rhythm

Keep this artifact compact. Prefer short bullets. Omit or mark `N/A` for fields that do not apply. Do not paste long chat transcripts or full visual artifacts here.

## Goal

Give the Ready screen one coherent entrance and attention rhythm, with reversible Idea Bank motion and stable controls through recording.

## Context

- The screen currently fades as a whole while controls use unrelated or no movement.
- `Need an idea?` shines continuously, while the primary recording action stays visually static.
- Idea Bank open and close transitions are not symmetric.

## Decisions

- Status labels fade in together; both action buttons rise 8px with the same 240ms easing.
- Use one four-second attention cycle: recording halo first, Idea Bank shine second, then rest.
- Repeating effects animate surfaces and rings, not button position.
- Trigger exits before the card unfolds from the top-right anchor; closing reverses the card motion.
- Keep start and finish controls at identical geometry and respect reduced motion.

## Acceptance Criteria

- Ready controls arrive as one coordinated group.
- `Start recording` and `Need an idea?` receive alternating attention, never simultaneous competing loops.
- Opening and closing the Idea Bank feels reversible and stays anchored.
- Starting recording does not move the open Idea Bank or bottom action.
- Reduced motion removes translations and repeating attention effects.

## Implementation Plan

1. Add brief trigger-exit and card-close phases to `RecordingPrompts`.
2. Add shared entrance and four-second attention keyframes.
3. Align card open and close transforms around the top-right origin.
4. Add reduced-motion fallbacks and run fast checks.

## Task Contract

- Scope: Ready overlay motion, Idea Bank reveal/close motion, and action attention states.
- Out of scope: Media logic, prompt selection, recording timing, and layout repositioning.
- Files or areas likely to change: `RecordingPrompts.tsx`; `index.css`.
- Interfaces or behavior contracts: Existing reveal and close callbacks remain authoritative.
- Risks and edge cases: Timer cleanup, close during shuffle, and reduced motion.
- Open questions: N/A.

## Verification Plan

- `npm run lint`
- `npm run typecheck`
- `git diff --check`

## Status

Implemented and verified with fast checks.

## Handoff Notes

- Next exact step: User visually reviews one full attention cycle and Idea Bank open and close.
- Files changed: `src/renderer/components/RecordingPrompts.tsx`; `src/renderer/index.css`; this task artifact.
- Commands run: `work-context`; `task-init`; `task-ready`; `npm run lint`; `npm run typecheck`; `git diff --check`.
- Errors encountered: N/A.
- Verification evidence: Status controls share a 220ms fade and action buttons share a 240ms, 8px entrance. A four-second cycle runs the recording halo during 0 to 24 percent and Idea Bank shine during 42 to 71 percent. Reveal waits for a 110ms trigger exit; close waits for a 140ms anchored card reversal. Timers clean up on unmount and reduced motion bypasses delayed transitions and repeating effects. Lint, typecheck, and whitespace checks pass.
