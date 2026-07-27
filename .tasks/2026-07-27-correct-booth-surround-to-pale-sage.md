# Correct booth surround to pale sage

Keep this artifact compact. Prefer short bullets. Omit or mark `N/A` for fields that do not apply. Do not paste long chat transcripts or full visual artifacts here.

## Goal

Make pale sage the dominant large-area booth colour. Keep dark green limited to the viewfinder, aperture, and small high-contrast details.

## Context

- The current outer surround incorrectly uses dark camera ink and viewfinder colours.
- Camera-project's Quiet Keepsake direction uses pale sage and warm ivory as dominant surfaces.

## Decisions

- Use the shared pale sage shell tokens for the outer surround.
- Preserve all layout, typography, behavior, and other colour-role decisions.

## Acceptance Criteria

- The large outer surround reads as pale sage/light green.
- Warm ivory remains the inner machine surface.
- Dark green remains on the camera viewfinder and aperture.
- No non-colour behavior or design property changes.

## Implementation Plan

1. Correct the surround token and gradient.
2. Clarify the dominant colour hierarchy in `docs/design.md`.
3. Run static and production bundle checks.

## Task Contract

- Scope: Outer guest-machine surround colour and matching documentation.
- Out of scope: All other design and behavior changes.
- Files or areas likely to change: `src/renderer/index.css`, `docs/design.md`.
- Interfaces or behavior contracts: None.
- Risks and edge cases: Maintain visible separation between the sage surround and ivory machine.
- Open questions: N/A.

## Verification Plan

- `npm run typecheck`
- `npm run lint`
- `npm run package`
- `git diff --check`

## Status

Implemented and verified.

## Handoff Notes

- Next exact step: User visually reviews the pale sage surround.
- Files changed: `src/renderer/index.css`; `docs/design.md`; this task artifact.
- Commands run: `work-context`; `task-init`; `task-ready`; `npm run typecheck`; `npm run lint`; `npm run package`; `git diff --check`.
- Errors encountered: None.
- Verification evidence: Typecheck, lint, production Vite bundle, Linux package, and diff whitespace checks pass.
