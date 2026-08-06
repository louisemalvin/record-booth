# Polish Ready screen labels and recording controls

Keep this artifact compact. Prefer short bullets. Omit or mark `N/A` for fields that do not apply. Do not paste long chat transcripts or full visual artifacts here.

## Goal

Make the Ready and Recording screens use clear labels, single-piece action buttons, and fully readable Idea Bank prompts without layout shifts.

## Context

- `Before you begin` is styled as a decorative chip but does not explain the screen.
- Start and finish controls split the icon button and label across two rows.
- One-line prompt truncation hides the suggestion text.

## Decisions

- Replace the heading chip with plain `CAMERA CHECK` text styled like `MICROPHONE CHECK`.
- Put icon and label inside one wide `Start recording` button.
- Apply the same single-button pattern to `Finish recording`.
- Reserve two lines for every idea row so full text can wrap without resizing the frame.
- Keep shuffle movement on prompt text only and borders stationary.

## Acceptance Criteria

- The Ready screen has a plain `CAMERA CHECK` label without pill chrome or display serif.
- Start and finish controls are each one accessible button containing icon and text.
- All suggestions remain fully readable, with up to two lines reserved per row.
- The Idea Bank height stays constant across prompt sets.
- Existing recording, lock, shuffle, and disabled behavior remains unchanged.

## Implementation Plan

1. Update Ready and Recording screen markup.
2. Restyle the camera label and recording controls.
3. Replace prompt truncation with fixed two-line rows.
4. Run fast lint and type checks.

## Task Contract

- Scope: Ready and Recording overlay copy, shutter controls, and Idea Bank row sizing.
- Out of scope: Recording logic, media APIs, prompt selection, and broader layout redesign.
- Files or areas likely to change: `ReadyScreen.tsx`; `RecordingScreen.tsx`; `index.css`.
- Interfaces or behavior contracts: Click handlers, disabled state, and accessible names remain.
- Risks and edge cases: Short-height windows and long prompts.
- Open questions: N/A.

## Verification Plan

- `npm run lint`
- `npm run typecheck`
- `git diff --check`

## Status

Implemented and verified with fast checks.

## Handoff Notes

- Next exact step: User visually reviews the Ready and Recording overlays.
- Files changed: `src/renderer/components/ReadyScreen.tsx`; `src/renderer/components/RecordingScreen.tsx`; `src/renderer/index.css`; this task artifact.
- Commands run: `work-context`; `task-ready`; `npm run lint`; `npm run typecheck`; `git diff --check`.
- Errors encountered: N/A.
- Verification evidence: Ready markup now uses plain `Camera check`; start and finish labels are inside their buttons; prompt text reserves `2.7em` and wraps normally. Lint, typecheck, and whitespace checks pass.
