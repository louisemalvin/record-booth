# Lock selected Idea Bank prompts during reshuffle

Keep this artifact compact. Prefer short bullets. Omit or mark `N/A` for fields that do not apply. Do not paste long chat transcripts or full visual artifacts here.

## Goal

Let guests lock any Idea Bank prompt they like so `More ideas` reshuffles only the unlocked rows.

## Context

- The Idea Bank shows three prompts and already has a 400 ms staggered ticket-reel shuffle.
- Prompt selection is owned by `App`; presentation and animation are owned by `RecordingPrompts`.
- Locks apply only to the current guest session and do not need persistence.

## Decisions

- Allow zero, one, two, or all three prompts to be independently locked.
- Keep locked rows stationary while unlocked rows animate out and in.
- Move unlocked prompts horizontally: exit left, enter from the right, with the amber sweep travelling left to right.
- Disable reshuffling when every prompt is locked and label that state clearly.
- Reset locks for a new guest session or a newly opened Idea Bank.

## Acceptance Criteria

- Each Ready-screen prompt has an accessible lock toggle with clear locked styling.
- Locked prompt text and row position survive repeated reshuffles.
- Unlocked replacements are unique and do not repeat any prompt from the previous set.
- Locked rows do not run ticket-out or ticket-in movement.
- Shuffle movement is horizontal rather than vertical.
- All-locked state cannot trigger a shuffle and remains easy to unlock.
- Recording-screen prompts remain read-only and visually clean.
- Prompt selection tests, lint, typecheck, full tests, packaging, whitespace, and runtime interaction checks pass.

## Implementation Plan

1. Add a pure, tested lock-aware reshuffle helper.
2. Store current-session locks in `App` and wire them through `ReadyScreen`.
3. Add compact accessible lock controls and locked-row styling.
4. Exclude locked rows from ticket movement and handle the all-locked state.
5. Verify normal, partially locked, all-locked, and reduced-motion interactions.

## Task Contract

- Scope: Idea Bank selection logic, current-session lock state, Ready-screen prompt controls, animation selectors, tests.
- Out of scope: Persisted favourites, custom prompt editing, prompt categories, and Recording-screen interaction.
- Files or areas likely to change: `recording-prompts.ts`; `App.tsx`; `ReadyScreen.tsx`; `RecordingPrompts.tsx`; `index.css`; prompt tests.
- Interfaces or behavior contracts: Existing three-prompt pool and `onShuffle` timing remain; locked values are prompt strings from the current set.
- Risks and edge cases: All rows locked, unlock during idle, lock state reset, duplicate replacements, stable React keys during animation.
- Open questions: N/A.

## Verification Plan

- Unit tests for one, multiple, and all locked prompts.
- Runtime interaction: lock one, shuffle twice, verify preservation; lock all, verify disabled; unlock one, shuffle.
- Reduced-motion interaction check.
- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run package`
- `git diff --check`

## Status

Implemented and verified.

## Handoff Notes

- Next exact step: N/A.
- Files changed: `src/renderer/recording-prompts.ts`; `src/renderer/recording-prompts.test.ts`; `src/renderer/App.tsx`; `src/renderer/components/ReadyScreen.tsx`; `src/renderer/components/RecordingPrompts.tsx`; `src/renderer/index.css`; this task artifact.
- Commands run: `work-context`; `task-init`; `task-ready`; focused prompt tests; runtime Electron checks through CDP; `npm run lint`; `npm run typecheck`; `npm test`; `npm run package`; `git diff --check`.
- Errors encountered: The first runtime demo bypassed the real lock-aware selector, so its harness was corrected and rerun. An initial test tuple needed an explicit `string[]` annotation for TypeScript.
- Verification evidence: 9 test files and 33 tests pass. With one row locked, that prompt kept its text and position while exactly two rows animated. Exit keyframes were `translateX(0)` to `translateX(-0.7rem)` and entry keyframes were `translateX(0.7rem)` to `translateX(0)`. All three locked changed the action to disabled `All ideas locked`; unlocking restored `More ideas`. Reduced motion faded only the two unlocked rows. Lint, typecheck, packaging, and whitespace checks pass.
