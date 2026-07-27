# Align record booth colour scheme with camera project

Keep this artifact compact. Prefer short bullets. Omit or mark `N/A` for fields that do not apply. Do not paste long chat transcripts or full visual artifacts here.

## Goal

Align the record-booth guest UI with camera-project's Quiet Keepsake colour system without changing composition, typography, spacing, motion, copy, or behavior. Document the canonical colour roles clearly.

## Context

- `camera-project/app/styles/tokens.css` is the palette source of truth.
- `camera-project/docs/design.md` defines the semantic colour roles and usage constraints.
- Record-booth already shares the core palette values but contains many independent hard-coded shades.
- Record-booth has no standalone design document.

## Decisions

- Preserve record-booth's existing semantic token names while matching them one-to-one with camera-project roles.
- Replace component-level colour literals with semantic tokens or token-derived `color-mix()` values.
- Keep amber restrained to the token interaction, ornaments, recording status, and focus accents.
- Add `docs/design.md` as the record-booth guest visual authority.

## Acceptance Criteria

- Core colour values match camera-project's Quiet Keepsake palette.
- Guest components do not define independent opaque hex palettes.
- The current layout, type, sizing, motion, copy, and application behavior are unchanged.
- `docs/design.md` clearly names the source palette, semantic mapping, allowed accent usage, and out-of-scope design properties.
- Typecheck and lint pass.

## Implementation Plan

1. Normalize record-booth colour tokens against camera-project.
2. Convert guest-machine, token, camera, and completion colours to semantic or derived token usage.
3. Add the canonical record-booth colour guidance to `docs/design.md`.
4. Run static checks and inspect the diff for non-colour changes.

## Task Contract

- Scope: Guest-facing colour tokens, colour declarations, and colour documentation.
- Out of scope: Layout, typography, spacing, radii, shadows' geometry, motion, copy, component structure, and behavior.
- Files or areas likely to change: `src/renderer/index.css`, `docs/design.md`.
- Interfaces or behavior contracts: No TypeScript or runtime contract changes.
- Risks and edge cases: Preserve contrast on viewfinder overlays and the tactile token's visual depth.
- Open questions: N/A.

## Verification Plan

- `npm run typecheck`
- `npm run lint`
- `git diff --check`
- Audit remaining colour literals in guest component rules.

## Status

Implemented and verified.

## Handoff Notes

- Next exact step: User visually reviews the colour alignment.
- Files changed: `src/renderer/index.css`; `docs/design.md`; this task artifact.
- Commands run: `work-context`; `task-init`; `task-ready`; `npm run typecheck`; `npm run lint`; `npm test -- --run`; `npm run make`; `git diff --check`; colour-literal audit with `rg`.
- Errors encountered: `npm run build` is not defined. `npm run make` built and packaged all Vite targets, then failed only while creating the ZIP because the system `zip` executable is missing.
- Verification evidence: Typecheck and lint pass; 3 test files and 7 tests pass; production renderer bundle and Linux package build pass; only canonical root tokens retain literal colour values; diff whitespace check passes.
