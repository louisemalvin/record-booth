# Bound camera recovery and prevent stuck reopening state

Keep this artifact compact. Prefer short bullets. Omit or mark `N/A` for fields that do not apply. Do not paste long chat transcripts or full visual artifacts here.

## Goal

Ensure `Reopening camera` always resolves to a healthy preview or an actionable Setup error within a bounded time. Retry a stalled high-bandwidth camera in a safer capture mode instead of repeating the same failing request.

## Context

- The physical FHD camera advertises 1280x720 MJPEG but emitted corrupted V4L2 buffers and stopped producing decoded frames.
- `getUserMedia()` currently has no timeout, so a wedged driver can leave `isLoadingVideo` and `isRecoveringCamera` true forever.
- Automatic retries reopen the same 1280x720 constraints and add a second fixed cooldown after open failures.
- Exhausted recovery in Setup currently leaves the organiser without an in-screen retry path.
- Device discovery remains browser API based. No hardware-specific identifiers or format probing belong in the app.

## Decisions

- Bound camera and microphone open requests and stop any stream that resolves after its deadline.
- Use the preferred 1280x720 profile initially and a generic lower-bandwidth profile after a video restart.
- Let the recovery policy own cooldown timing; do not add another fixed delay after a failed reopen.
- Keep Setup active with a clear technical error after retries are exhausted. Guest states may still enter the out-of-service screen.

## Acceptance Criteria

- `Reopening camera` cannot remain indefinitely because every media-open request has a deadline.
- A late stream is stopped and cannot leak tracks after the request times out.
- The first video restart uses a maximum 640px-wide compatibility profile while preserving the selected device.
- Failed retries remain bounded and do not double-apply cooldown delays.
- Exhausted retries in Setup stop the recovery indicator and expose an organiser-visible error with Refresh devices still available.
- Healthy camera and audio flows, recording interruption handling, and selected-device isolation remain intact.
- Focused tests, lint, typecheck, the full unit suite, packaging, and whitespace checks pass.

## Implementation Plan

1. Add a tested media-request timeout helper with late-stream cleanup.
2. Add tested preferred and compatibility video constraints.
3. Track video recovery level in `useMediaStreams` and apply the timeout to both source requests.
4. Remove duplicate retry delay and keep exhausted Setup recovery actionable.
5. Exercise physical and fake-device runtime paths, then run all gates.

## Task Contract

- Scope: Renderer media acquisition, restart profiles, camera retry timing, Setup exhausted-recovery behavior, and focused tests.
- Out of scope: V4L2 format selection, driver changes, hardware replacement, long soak testing, and UI redesign.
- Files or areas likely to change: `src/renderer/hooks/useMediaStreams.ts`, camera recovery helpers/tests, `App.tsx`, and the task artifact.
- Interfaces or behavior contracts: Continue using `enumerateDevices`, `getUserMedia`, and `devicechange`; keep audio/video source streams separate; preserve `restart(kind)`.
- Risks and edge cases: A timed-out request may resolve later; low-resolution fallback must stay generic across cameras; device selection changes must reset the preferred profile.
- Open questions: N/A.

## Verification Plan

- Focused timeout and constraint tests.
- Physical camera path resolves to healthy or actionable Setup state without an indefinite overlay.
- Fake media path reaches Start booth at the preferred profile.
- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run package`
- `git diff --check`

## Status

Implemented and verified. Camera reopening is bounded and the physical camera recovered from a forced ended-track event.

## Handoff Notes

- Next exact step: N/A.
- Files changed: `src/renderer/media-stream.ts`; `src/renderer/media-stream.test.ts`; `src/renderer/hooks/useMediaStreams.ts`; `src/renderer/App.tsx`; this task artifact.
- Commands run: `work-context`; `task-ready`; physical V4L2 inspection; live Electron/CDP recovery check; `npm run lint`; `npm run typecheck`; focused and full `npm test`; `npm run package`; `git diff --check`.
- Errors encountered: The physical camera previously produced corrupted or missing frames. No implementation or verification errors remain.
- Verification evidence: Timeout and late-stream cleanup tests pass; preferred and compatibility constraints are covered. The full suite passes with 9 files and 30 tests. Lint, typecheck, package, and whitespace checks pass. The physical camera reached Start booth at 1280x720; a forced ended-track event showed `Reopening camera`, reopened in compatibility mode, then cleared the recovery state.
