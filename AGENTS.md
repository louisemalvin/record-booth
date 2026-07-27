# record-booth Agent Guide

## Project

Offline-first Linux desktop kiosk for wedding guests to record short video messages. Current stage: functional prototype validating device selection, recording, local saving, and kiosk flow.

## Stack

- Runtime: Electron Forge with Vite
- Framework: React, TypeScript, Tailwind CSS
- Package manager: npm
- Database: None - JSON settings in Electron user data
- Deployment: Linux desktop build

## Commands

- Install: `npm install`
- Dev: `npm start`
- Test: `npm test`
- Lint: `npm run lint`
- Typecheck: `npm run typecheck`
- Build: `npm run make`

## Architecture

- `src/main/`: privileged Electron window, kiosk, settings, and recording persistence code.
- `src/preload/`: narrow, typed IPC bridge only.
- `src/renderer/`: React state, browser media APIs, and basic Tailwind UI.
- `.tasks/`: active implementation contracts and verification evidence.

## Known Traps

- Keep Node.js and Electron APIs out of the renderer. Access privileged functionality only through `window.booth`.
- Keep selected video and audio streams separate and combine their tracks only for recording.
