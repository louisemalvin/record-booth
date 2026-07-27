# Wedding message booth functional prototype

Keep this artifact compact. Prefer short bullets. Omit or mark `N/A` for fields that do not apply. Do not paste long chat transcripts or full visual artifacts here.

## Goal

Deliver a Linux Electron kiosk prototype for recording wedding messages from separately selected webcam and USB microphone, saving local WebM files without disrupting guest flow.

## Context

- Fresh repository. Must run offline after dependencies are installed.
- Electron Forge, Vite, React, TypeScript, and Tailwind CSS are required.
- No routes, backend, database, cloud, user accounts, playback, retakes, or final design work.

## Decisions

- Two top-level modes: Setup and Booth. Booth states: idle, ready, recording, end, error.
- CSS-mirror preview only. Recorded stream stays unmirrored.
- Separate camera and microphone streams; combine selected tracks in `MediaRecorder`.
- Background, sequential main-process save queue; settings stored as JSON under Electron user data.
- Start Booth validates devices and output directory, enters kiosk; Ctrl+Shift+Alt+Q exits to Setup and preserves active recordings.
- Default maximum recording duration: 120 seconds; bounds: 10 to 600 seconds. End timer: fixed 5 seconds.

## Acceptance Criteria

- Device selectors, mirrored 16:9 preview, responsive microphone meter, device refresh, and persisted settings work.
- Guest flow completes Setup -> Idle -> Ready -> Recording -> End -> Idle with a configurable duration limit.
- WebM recordings contain selected video and audio, are uniquely named and saved to selected directory in the background.
- Kiosk mode and organiser exit shortcut work, including finalising an active recording.
- Production renderer has context isolation, no Node integration, and a restricted preload API.

## Implementation Plan

- Scaffold Electron Forge Vite React TypeScript project and Tailwind configuration.
- Implement typed settings, restricted preload IPC, directory validation, recording queue, and kiosk handling.
- Implement media stream, microphone meter, recorder, timer hooks, reducer, and screens.
- Add README and run static validation/build checks.

## Task Contract

- Scope: Complete functional prototype described in handoff.
- Out of scope: Explicit prototype non-goals in the handoff.
- Files or areas likely to change: All initial project files, then `src/main`, `src/preload`, `src/renderer`, `README.md`.
- Interfaces or behavior contracts: Typed `window.booth` API only; main owns disk, settings, kiosk, and shortcut.
- Risks and edge cases: Linux device availability and permissions require physical-hardware verification after static checks.
- Open questions: N/A.

## Verification Plan

- Run lint, typecheck, and production build/package checks where available.
- Manual Linux checklist: device select/reconnect, audio/video file integrity, duration stop, 20 sessions, and kiosk exit while recording.

## Status

Implementation complete; automated checks pass. Physical Linux hardware validation remains pending.

## Handoff Notes

- Next exact step: run the Linux hardware checklist with the intended webcam, USB microphone, output folder, and kiosk display.
- Files changed: project scaffold, `src/main`, `src/preload`, `src/renderer`, `src/shared`, `README.md`, package manifests, and this artifact.
- Commands run: `npm install`, `npm test`, `npm run lint`, `npm run typecheck`, `npm run package`, `npm run make`.
- Errors encountered: `npm run make` requires the system `zip` command, which is not installed in this environment. No hardware is available for camera, microphone, reconnect, or repeated-session checks.
- Verification evidence: 3 Vitest files and 8 tests passed; lint passed; TypeScript passed; Forge package passed; packaged `app.asar` contains `.vite/build/main.js`, `.vite/build/preload.js`, and `.vite/renderer/main_window/index.html`.
