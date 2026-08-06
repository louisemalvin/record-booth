# Event-day reliability, audio engine, and recording UI polish

Keep this artifact compact. Prefer short bullets. Omit or mark `N/A` for fields that do not apply. Do not paste long chat transcripts or full visual artifacts here.

## Goal

Make the booth dependable for a long unattended wedding session, recover cleanly from camera stalls, prove a recording is on disk before thanking the guest, and capture a dynamic microphone at a usable voice level. Polish the camera flow so recording state is unmistakably red, controls have breathing room, and the Idea Bank belongs to the existing machine/paper visual language.

## Context

- Intended deployment is one offline Linux laptop with a selected webcam, USB dynamic microphone, and local or attached output storage.
- Existing uncommitted Ready/Recording redesign work belongs to the user and must be preserved.
- Renderer media access stays behind browser APIs; privileged persistence stays behind `window.booth`.
- Selected video and audio source streams remain separate; only the recorder receives a combined stream.
- The current app has no live-frame stall detection or stream restart control.
- The current level meter measures raw RMS with an arbitrary multiplier while recordings use the raw microphone track.
- The current End screen says `Message saved` before the asynchronous file write is known to have completed.
- Lavish is explicitly excluded.

## Decisions

- Use a decoded-frame watchdog for the mounted preview and a controlled camera restart path with cooldown and visible recovery state.
- Never silently restart a video track during an active recording. Stop and preserve the partial message, recover the camera, then make the interruption clear.
- Process audio once through a reusable Web Audio graph: voice high-pass, compressor, user-configurable gain, true RMS/peak analysis, and a processed recording track. Do not connect audio to speakers.
- Persist microphone gain in settings and expose a dBFS-based setup check with quiet/good/hot guidance.
- Resolve `saveRecording` only after durable file completion, using a same-directory temporary file, file sync, and atomic rename.
- Add a Saving guest state. Show success only after the main process confirms the final file.
- Keep prompts optional and compact. Restyle them as a dark translucent viewfinder note with the cream/sage/amber palette instead of a detached white popover.
- Shuffle prompts as a short ticket-reel sequence: stagger rows out and in, rotate the refresh mark once, and sweep a restrained amber line across the list. Use an opacity-only reduced-motion fallback.
- Use conventional recording red for the Ready shutter, REC indicator, timer accent, and Finish control without making secondary UI compete.
- Remove the inner safe-frame line and increase the camera-stage inset so overlays no longer collide with borders.

## Acceptance Criteria

- A stalled live preview is detected and the camera can be reopened without closing the application.
- Automatic camera recovery is bounded, does not loop continuously, and never destroys an active recording without first stopping it.
- Track-ended and recovery behavior leaves the kiosk usable or presents an actionable organiser state.
- End never claims a message was saved until the final file exists and the write has completed successfully.
- Failed writes leave no file that looks complete, retain recoverable recording data for the running process, and show an organiser-visible error.
- The recorder uses the processed microphone track and source video track without stopping either source when recorder startup fails.
- Audio metering is based on dBFS, includes peak/clipping information, and the same processed signal is recorded.
- Microphone gain is persisted, bounded, adjustable in Setup, and defaults conservatively for a dynamic microphone.
- Setup tells the organiser whether test speech is too quiet, in a useful range, or clipping.
- Idea Bank, Ready, and Recording overlays remain legible and cohesive at 16:9, 16:10, 4:3, and the configured minimum 960x600.
- Idea Bank reshuffling is visibly responsive, cannot be double-triggered mid-sequence, completes quickly, and has no positional movement under reduced motion.
- Recording state uses clear red conventions; Ready and Recording keep identical preview geometry.
- Controls and decorative borders do not collide; animations are restrained and respect reduced motion.
- Automated tests cover settings normalization, audio level math, recording persistence, state transitions, and recovery policy.
- A documented hardware preflight and repeated-session soak procedure exists for the intended event laptop.
- Typecheck, lint, unit tests, packaging, whitespace checks, and available runtime/visual checks pass.

## Implementation Plan

1. Add testable camera recovery policy and expose controlled stream restarts.
2. Add preview frame health reporting and guest/setup recovery presentation.
3. Build the processed audio engine, dBFS metering, gain setting, and setup guidance.
4. Make recording persistence completion-aware and add Saving/success/error state handling.
5. Refine Idea Bank, recording-red controls, spacing, ticket-reel reshuffling, and reduced-motion animation.
6. Add persistence, audio, recovery, and state tests plus an event-day reliability runbook.
7. Run automated gates, package, and exercise the available runtime/visual paths.

## Task Contract

- Scope: Media stream lifecycle, preview health, audio processing/metering, recorder/save completion, guest state flow, setup calibration UI, camera-flow styling, tests, and operator runbook.
- Out of scope: Cloud backup, multi-camera capture, video post-processing, speech recognition, remote monitoring, and new hardware purchases.
- Files or areas likely to change: `src/renderer/hooks`, camera/ready/recording/setup/end components, `App.tsx`, app reducer, shared settings/types, preload/IPC, recording store, CSS, tests, README/docs.
- Interfaces or behavior contracts: `window.booth` remains narrow and typed; output files remain WebM; existing saved settings normalize forward; recorder combines one video and one processed audio track only.
- Risks and edge cases: Browser audio context suspension, unsupported audio constraints, false stall detection during hidden/unmounted previews, recovery loops, track loss mid-recording, disk unplug/full, partial files, IPC memory pressure, clipping after gain, feedback if audio is monitored, short-height overlay collisions.
- Open questions: N/A.

## Verification Plan

- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run package`
- `git diff --check`
- Automated tests for pure audio/recovery policy and real temporary-directory persistence.
- Runtime flow: Setup -> Idle -> Ready -> Recording -> Saving -> End -> Idle.
- Runtime fault checks where hardware permits: camera unplug/replug while Ready and Recording; output directory unavailable during save; ten or more repeated recordings; 30+ minute preview soak.
- Visual checks at 1280x800, 16:9, 16:10, 4:3, and 960x600 with Idea Bank closed/open and reduced motion.

## Status

Implemented and verified at the requested code/API level. The optional event-specific physical preflight remains documented for the organiser.

## Handoff Notes

- Next exact step: User reviews the ticket-reel shuffle in the normal booth flow; run the optional event-day checklist before deployment.
- Files changed: Renderer media/audio hooks and camera flow; main-process recording store and IPC; shared settings/types; tests; CSS/components; README; reliability runbook; recording verifier.
- Commands run: `work-context`; `task-ready`; `npm run lint`; `npm run typecheck`; `npm test`; `npm run package`; `npm run make`; `git diff --check`; `npm run verify:recordings -- "/home/ltanaka/Videos/Wedding Message Booth"`; live Electron/CDP inspection with physical and fake media devices; `ffprobe`.
- Errors encountered: `npm run make` reaches the ZIP maker but the host has no `zip` executable (`spawn zip ENOENT`). Existing-output verification found 3 of 24 files with severe video packet loss. The current physical FHD camera emitted a V4L2 corrupted-buffer warning and correctly entered bounded recovery. An initial isolated React test harness used mismatched module URLs; the corrected same-module harness passed.
- Verification evidence: 8 test files and 26 tests pass; lint, typecheck, package, and whitespace checks pass. Durable persistence tests use real temporary directories. Device discovery uses `enumerateDevices`, `getUserMedia`, and `devicechange`; a stale saved microphone ID reconciled to the currently exposed inputs. Responsive live checks pass at 2048x1152 and 960x600. The Idea Bank uses one subtle heart, short copy, and no explanatory subtitle. Runtime reshuffling showed 3 staggered outgoing rows, 3 incoming rows, one amber sweep, one refresh rotation, button locking, changed prompts, and a clean 400 ms settle. Emulated reduced motion showed only 3 opacity fades and no sweep or rotation. The verifier accepts 21 of 24 existing recordings and identifies the three known lagging captures.
