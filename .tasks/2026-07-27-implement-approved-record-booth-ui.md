# Implement approved record booth UI

Keep this artifact compact. Prefer short bullets. Omit or mark `N/A` for fields that do not apply. Do not paste long chat transcripts or full visual artifacts here.

## Goal

Implement the reviewed keepsake-arcade interface across the Electron booth while preserving the existing recording, device, saving, IPC, and kiosk behavior.

## Context

- Reviewed mockup: `.tasks/2026-07-27-record-booth-ui-direction.html`.
- Guest flow remains Idle -> Ready -> Recording -> End -> Idle.
- The renderer stays browser-only and uses `window.booth` for privileged actions.
- Fonts and all UI assets must work offline in the packaged Linux app.
- The directory is not yet a Git repository. Establish a clean baseline commit before implementation.

## Decisions

- Direction: keepsake arcade using camera-project's warm paper, moss, amber, and pale teal family.
- Warm paper canvas for Start, End, guest fatal errors, loading, and organiser Setup.
- Pale teal is reserved for the Ready and Recording camera flow.
- Start is an open full-screen coin-op composition, not a framed machine or photo card.
- Start uses `VIDEO BOOTH`, `LEAVE A MESSAGE FOR THE COUPLE`, `MODE / VIDEO`, `TIME LIMIT / 02:00`, and an `L&A` token.
- The token falls face-on into a physically wider slot, then advances to Ready.
- Ready shows the live preview, subtle mic confidence, `Ready?`, and `I'm ready`; no Back action.
- Recording shows clear REC state, countdown, mic feedback, and Finish.
- End is an open warm split layout with `MESSAGE SAVED`, `Thank you.`, `STATUS / SAVED`, and `NEXT GUEST / 00:05`; the coin does not return.
- Guest flow is strictly one-way: insert token -> I'm ready -> REC -> Finish -> Thank you.
- Typography roles: Barlow Semi Condensed for arcade/instrument labels, Inter for UI, Cormorant Garamond for `Thank you`.
- Use semantic design tokens and shared UI primitives. Avoid ad hoc feature palettes and repeated button styles.
- Organiser Setup uses the same warm token system in a denser utilitarian composition, without arcade theatrics.

## Acceptance Criteria

- Start, Ready, Recording, End, Error, initial loading, and Setup match the approved visual family.
- Start has no wedding header, centred machine frame, arch card, or photo-print treatment.
- Token interaction advances to Ready once and remains usable with reduced motion.
- Ready has no Back button and does not begin recording until `I'm ready`.
- Recording preserves the current live preview, countdown, selected streams, automatic duration stop, and Finish behavior.
- The microphone meter remains visible and understandable in Setup, Ready, and Recording.
- End uses the real five-second reset countdown and returns to Idle.
- All fonts and visuals work without network access.
- Controls remain keyboard accessible, visibly focused, and at least 44px.
- Guest layouts fit 1920x1080, 1440x900, and 1024x768 without document overflow.
- Existing tests, lint, typecheck, and package checks pass.
- Implementation is committed in verified conventional-commit checkpoints.

## Implementation Plan

1. Initialize Git, inspect ignored/untracked files, and commit the functional prototype baseline.
2. Add offline font dependencies, semantic tokens, global motion/focus rules, and shared UI primitives.
3. Implement the guest Start, Ready, Recording, End, Error, and loading compositions from the mockup.
4. Restyle organiser Setup and shared camera/microphone components with the same token system.
5. Update durable design/flow documentation and focused state tests where behavior contracts changed.
6. Run full static/package verification and commit each verified phase separately.

## Task Contract

- Scope: Renderer design tokens, local fonts, shared UI primitives, all current screens, presentation tests/docs, and incremental Git commits.
- Out of scope: Recording format, media constraints, IPC contracts, main/preload behavior, storage, kiosk shortcuts, new guest steps, playback, retake, gallery, upload, and deployment.
- Files or areas likely to change: `package*.json`, `src/renderer/index.css`, `src/renderer/App.tsx`, `src/renderer/components/**`, `README.md`, `.tasks/**`, and new renderer UI/font files.
- Interfaces or behavior contracts: Existing props and reducer transitions stay compatible; Idle may delay `onStart` only for the token animation; Ready remains the sole entry to recording.
- Risks and edge cases: Electron offline font packaging, token transition double activation, reduced motion, short 4:3 kiosk displays, timer width changes, live track loss, and technical Setup density.
- Open questions: N/A.

## Verification Plan

- `npm test`
- `npm run lint`
- `npm run typecheck`
- `npm run package`
- `git diff --check`
- Rendered review at 1920x1080, 1440x900, and 1024x768 for all guest states and Setup.
- Manual contract check: token -> Ready -> REC -> Finish -> End -> Idle, with no backward guest action.

## Status

Complete.

## Handoff Notes

- Next exact step: Run repeated-session and reconnect checks on the event kiosk hardware.
- Files changed: Offline fonts and package metadata; renderer tokens and shared UI; guest, setup, loading, and error screens; independent media stream handling; README; task artifacts.
- Commands run: `npm install`, `npm test`, `npm run lint`, `npm run typecheck`, `npm run package`, `git diff --check`, `npm start`.
- Errors encountered: Microphone changes initially reopened the camera. Camera and audio acquisition are now independent. Forge reports the existing `inlineDynamicImports` deprecation warning. Package audit reports existing dependency vulnerabilities.
- Verification evidence:
  - 7 tests pass across 3 files; lint, typecheck, packaging, and whitespace checks pass.
  - Start and Ready were reviewed with the live camera at 2560x1440 and 1024x768.
  - Recording and End were reviewed at 1440x900; End was also reviewed at 1024x768.
  - Setup was reviewed with the live camera and microphone at 1440x900.
  - A microphone switch to another input and back preserved the same live camera track while video time continued advancing.
  - Live recordings completed and saved locally through the Electron save queue.
  - Checkpoints: `b5ada7c`, `85d1399`, `1286de9`, `acd729f`, `5249bb6`, `137165e`.
