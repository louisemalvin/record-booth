# Refine home frame and coin drop

Keep this artifact compact. Prefer short bullets. Omit or mark `N/A` for fields that do not apply. Do not paste long chat transcripts or full visual artifacts here.

## Goal

Simplify the home entry screen frame and coin insertion after visual review.

## Context

- The current frame looks rough because decorative lines overlap.
- User will perform visual review and requested minimal verification.

## Decisions

- Remove all leaves and corner ornaments.
- Keep small hearts in the central text ornaments and coin face.
- Use clean straight rectangular frame rules only.
- Coin insertion is a short vertical fall with the slot opening as a fixed clipping boundary.
- Split the black opening into a back lip below the coin and a front lip above it.
- Keep the prompt text unchanged during insertion.
- Make idle-screen text unselectable.
- Run the idle nudge and glint more often, with a smooth non-scaling hover state.

## Acceptance Criteria

- Frame has no overlapping strokes, leaves, corner hearts, or curved ornament lines.
- Central text ornaments retain their hearts.
- Coin is progressively swallowed at the opening instead of appearing behind the plate.
- The coin visibly falls between the two black opening lips at their center seam.
- No `Token accepted` copy appears.
- Idle text cannot be selected.
- Hover does not snap or enlarge; idle motion and glint recur more frequently.
- Start callback still fires once and reduced motion remains immediate.

## Implementation Plan

1. Reduce the ornamental frame component to straight rules.
2. Keep heart flourishes in the central composition while corners stay clean.
3. Layer the white frame, black back lip, coin, and black front lip independently.
4. Polish selection, hover, nudge, and glint behavior.

## Task Contract

- Scope: Idle frame, flourishes, and token insertion motion.
- Out of scope: Other screens and broader visual changes.
- Files or areas likely to change: Idle components and idle CSS.
- Interfaces or behavior contracts: `onStart` remains single-fire.
- Risks and edge cases: Coin must disappear behind the slot cleanly.
- Open questions: N/A.

## Verification Plan

- `npm run lint`
- `npm run typecheck`

## Status

Complete.

## Handoff Notes

- Next exact step: User visual review of the split opening.
- Files changed: `IdleScreen.tsx`, `SimpleFrame.tsx`, `TokenStartControl.tsx`, `index.css`, and this artifact.
- Commands run: `work-context`, `task-init`, `task-ready`, `npm run lint`, `npm run typecheck`.
- Errors encountered: N/A.
- Verification evidence: Lint and typecheck pass. Visual verification remains with the user.
