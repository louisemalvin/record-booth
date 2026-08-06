# Viewfinder redesign of Ready and Recording screens

Keep this artifact compact. Prefer short bullets. Omit or mark `N/A` for fields that do not apply. Do not paste long chat transcripts or full visual artifacts here.

## Goal

Replace the side-rail layout on Ready and Recording with a full-bleed camera preview and floating overlay controls (viewfinder style), so guests get one obvious circular action and an unchanged preview between states.

## Context

- Direction chosen in chat discussion: Viewfinder (over Control shelf and Order of service alternatives).
- Kiosk runs on a normal laptop: mouse/trackpad input, widescreen aspect. No touch targets required; hover states available.
- Recording must mirror the Ready overlay system so the preview and control positions never move.
- Supersedes the rail-based Ready UI from `.tasks/2026-07-27-redesign-guest-recording-and-end-flow.md` (that task's other decisions - shell, shutter transition, prompt logic, mic guidance - still stand).
- Design tokens, typography, grain, sage machine shell, and vertical shutter transition are unchanged.

## Decisions

- Camera preview fills the card interior; the side control rail is removed entirely.
- All overlay controls sit on dark blurred scrim chips (`--color-viewfinder` based, backdrop blur), positioned absolute over the preview.
- Ready overlay layout:
  - Top-center: `Before you begin` heading chip.
  - Bottom-center: circular shutter button (cream ring, moss face, video icon) with `Start recording` caption beneath; hover lift for pointer.
  - Bottom-left: mic check chip with bars + single status word (`Say something`, `Move closer`, `Perfect`, `Too close`).
  - Top-right: `Need an idea?` paper chip; opens the Idea Bank card directly below it; collapsed by default.
- Idea Bank card overlays the preview (top-right, below its chip); shows 3 prompts + `More inspiration`; closes via the chip or outside click.
- Recording overlay layout mirrors the same positions:
  - Top-left: REC chip with pulsing dot.
  - Top-center: countdown (tabular numerals, on scrim).
  - Bottom-left: mic level chip (same spot and size as Ready mic check).
  - Bottom-center: Finish button in the same circular position as the shutter button.
  - Locked prompts (only if the guest opened Idea Bank) appear as a compact read-only card under the top-right area, same position as Ready's open card.
- Mic guidance stays advisory; prompt draw/shuffle/lock logic unchanged; reduced-motion behavior unchanged.
- Guest-screen text remains unselectable.

## Acceptance Criteria

- Ready and Recording show the identical preview size, crop, and position; nothing shifts when recording starts.
- Start recording is the single dominant action on Ready; all secondary controls are visually subordinate.
- Every overlay control remains legible over bright and dark camera scenes (scrim + blur).
- Mic distance feedback remains visible and stable on Ready; Recording shows live level in the same corner.
- Idea Bank opens/closes without moving any other overlay control; prompt set still locks at recording start.
- Focus-visible outlines work for keyboard users; `prefers-reduced-motion` still yields instant state changes.
- Layout holds at 16:9, 16:10, and 4:3 window aspects and short heights without clipped controls.
- Existing typecheck, lint, and unit tests pass.

## Implementation Plan

1. Rework `CameraSessionLayout` into a full-bleed stage with an overlay layer; drop the rail grid.
2. Rebuild `ReadyScreen` as overlay chips + shutter button per layout above.
3. Rebuild `RecordingScreen` as mirrored overlay chips + Finish button.
4. Adapt `RecordingPrompts` into the floating top-right card (open/close, outside-click dismissal).
5. Adapt `MicrophoneMeter` distance/compact variants into scrim chip styling.
6. Replace rail CSS in `index.css` with overlay/chip/shutter styles; keep tokens; handle aspect + short-height cases.
7. Run typecheck, lint, tests, and package.

## Task Contract

- Scope: Ready screen UI, Recording screen UI, camera session layout, prompt card and mic meter presentation, supporting CSS.
- Out of scope: state machine, recorder, media streams, settings, persistence, idle/end/setup screens, transition mechanics, prompt content, mic threshold logic.
- Files or areas likely to change: `src/renderer/components/CameraSessionLayout.tsx`, `ReadyScreen.tsx`, `RecordingScreen.tsx`, `RecordingPrompts.tsx`, `MicrophoneMeter.tsx`, possibly `App.tsx` (prop wiring only), `src/renderer/index.css`.
- Interfaces or behavior contracts: Component props and recorder callbacks stay compatible; prompt lock and advisory mic behavior unchanged.
- Risks and edge cases: Overlay legibility over bright scenes (scrim/blur required); Idea Bank card must not cover the shutter button; outside-click dismissal without stealing the first click; small/short windows; reduced motion; keyboard focus order on absolutely positioned controls.
- Open questions: N/A.

## Verification Plan

- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run package`
- User visual review of Ready -> Recording (collapsed and revealed Idea Bank, bright/dark scenes, 16:9 and 4:3 window sizes).

## Status

Implemented. Awaiting user visual review.

## Handoff Notes

- Next exact step: User reviews Ready -> Recording at laptop widescreen and narrow/short window sizes, with Idea Bank closed and open.
- Files changed: `src/renderer/App.tsx`; `src/renderer/components/CameraSessionLayout.tsx`; `ReadyScreen.tsx`; `RecordingScreen.tsx`; `RecordingPrompts.tsx`; `src/renderer/index.css`.
- Commands run: `work-context`; `task-init`; `task-ready`; `npm run typecheck`; `npm run lint`; `npm test`; `npm run package`.
- Errors encountered: N/A.
- Verification evidence: Typecheck, lint, all 9 tests, and Linux packaging pass. `CameraSessionLayout` is now a full-bleed stage with an overlay slot; `MicrophoneMeter` and prompt logic are behaviorally unchanged.
