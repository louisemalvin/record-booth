# Close remaining recording reliability gaps and simplify lifecycle state

## Goal

Make the current booth safe to use unattended on the intended Linux laptop by closing the remaining reproducible recording, exact-device, storage-preservation, and recovery-state gaps. Add focused regression coverage for the real lifecycle, then remove only complexity that is demonstrably dead or duplicative.

This is a follow-up to `2026-08-16-harden-unattended-recording-and-recovery.md`. That contract remains the behavioral source of truth except where this contract tightens or corrects it. Do not redesign the approved guest experience, replace the recording architecture, or broaden this into a general refactor.

The task is not complete merely because automated checks pass. The packaged application must complete the physical camera, microphone, duration, recovery, and output-folder matrix in this contract on the intended Linux booth.

## Starting point and working-tree rules

Begin from the current repository state. Do not reset, discard, or overwrite existing work.

Commit `b3c10ae` is the verified baseline recorder lifecycle fix and includes:

- `src/renderer/hooks/useRecorder.ts`
- `src/renderer/hooks/useRecorder.test.tsx`
- `package.json`
- `package-lock.json`

Retain that work and treat it as the baseline for this contract. It fixes an effect-cleanup regression that could stop a new recording shortly after the Ready-to-Recording transition. Extend its coverage for the additional lifecycle cases below; do not revert it or reimplement the same fix through another parallel path.

Obsolete untracked redesign tasks and HTML prototypes were removed before this baseline so they cannot be mistaken for current requirements. Do not recreate or use them as implementation guidance. The current application plus the two 2026-08-16 reliability contracts are authoritative.

Before each commit, inspect the exact diff and stage only files belonging to that coherent change. Do not apply repository-wide formatting or dependency churn.

## Non-negotiable behavior

- Keep Node.js, Electron, and filesystem access out of the renderer. Privileged operations continue through the narrow typed `window.booth` preload bridge.
- Keep the selected video source stream and selected raw audio source stream separate. Combine the video track with the processed audio destination track only when constructing the recording stream.
- Keep the incremental one-session main-process writer. Opening the main-process recording session before `MediaRecorder.start()`, ordered chunk appends, and background finalization are required reliability mechanisms, not overengineering to remove.
- Never accumulate or resend the whole recording in renderer or main-process memory.
- Never fall back to a default, first-enumerated, or different camera or microphone.
- Preserve every byte that may have reached a recording partial. Delete a partial only after checking the actual on-disk file size and finding it to be exactly zero.
- Keep the current guest UI, Idea Bank autonomy, Ready/Recording/Wrapping behavior, 15-second ending countdown, and launch-into-Setup behavior.
- A device interruption may recover automatically only after the interrupted recording has finalized successfully and both exact configured devices have been continuously healthy for two seconds.
- Storage, incremental-writer, recorder, and finalization failures remain Out of service. They must never time out or auto-return to Idle.

## Required corrections

### 1. Make recorder callbacks current for the whole session

The active recorder session must use the latest transition and failure callbacks even when React renders new callback functions after recording begins. In particular, the maximum-duration timer must not retain the Ready-state version of `onStopRequested` and leave the UI stuck in Recording after the recorder has stopped.

- Keep the recording session alive across ordinary callback-prop identity changes.
- Do not put changing callback identities back into the recorder lifecycle effect in a way that reintroduces the cleanup race fixed by the current working tree.
- Make `start`, `stop`, track interruption, append failure, finalization completion, and the maximum-duration timer converge through one idempotent stop/finalization path.
- Manual Finish and maximum-duration stop must both transition immediately to Wrapping while finalization continues in the background.
- Recheck the selected video source track, selected raw audio source track, and processed audio track after `startRecordingFile` resolves and before calling `MediaRecorder.start()`. If a selected source became unavailable while the main-process session was opening, abandon the zero-byte session and enter the appropriate recovery path.
- A stop request, recorder event, device event, or write failure arriving more than once must not append, finalize, or abandon the same session twice.

Prefer stable functions plus refs for current values, or an equivalently small design. Do not add an event bus, state-machine package, or new lifecycle framework.

### 2. Require a named physical microphone

Chromium can expose synthetic audio input aliases such as `default` and `communications`. They are not exact physical device selections because they can silently follow a different microphone.

- Exclude reserved pseudo-device IDs `default` and `communications` from selectable microphone options and exact-device presence checks.
- Never pass a reserved pseudo-device ID as the selected microphone constraint to `getUserMedia`.
- Treat a persisted reserved ID as unconfigured. Do not silently rewrite it to another device ID.
- Show the disabled `Select a microphone` placeholder and keep Start Booth disabled until the organiser selects a named physical microphone.
- Preserve the existing temporary permission bootstrap only for permission and labelled enumeration. Its default stream must never become the saved, preview, processed, or recording source.
- Do not filter a device because of its display label alone. The rule is based on the reserved device ID.
- Continue requiring the exact persisted camera ID and exact physical microphone ID. No fallback constraints or first-device substitution are allowed.

### 3. Treat the selected output directory as authoritative

An explicitly selected or persisted output path must already exist. The application must not recreate a missing path because a removed drive could otherwise be replaced with a same-named directory on the local filesystem.

- Remove recursive directory creation from output validation, recording start, append/finalize support, and abandoned-partial recovery for persisted or explicitly selected paths.
- If the selected path is absent, not a directory, denied, read-only, or has an I/O failure, return the existing `Output folder unavailable` Out-of-service/Setup error as appropriate.
- Never create a missing mount point or selected directory while attempting to validate, record, or recover partials.
- A folder returned by the native folder picker already exists and must be validated, not created.
- On a genuinely fresh install with no persisted settings file, the application may establish `~/Videos/Wedding Message Booth` once as part of creating the initial default settings. After settings have been persisted, that path is authoritative and must not be silently recreated if it disappears.
- Distinguish inability to access the output directory from failure to rename a partial found during a successful scan. A missing/unavailable directory is `Output folder unavailable`; `An incomplete recording could not be recovered` is reserved for a partial that was actually found but could not be preserved or renamed.
- Revalidate at recording start so a path removed after Setup validation cannot begin a recording elsewhere.

### 4. Preserve bytes based on the filesystem, not a counter

A filesystem write can partially succeed and then reject. An in-memory `bytesWritten === 0` value is therefore not proof that the partial file is empty.

- After an append/write failure, best-effort sync the open handle and close it.
- Before deciding whether abandonment may delete the partial, `stat` its path and use the actual file size.
- Delete only when the actual size is exactly zero.
- Leave every non-empty or unknown-size partial in place for launch recovery. If `stat`, sync, or close fails, preserve rather than delete.
- Do not use the in-memory byte counter as deletion authority.
- Clear the active in-memory session safely even when cleanup operations fail, while retaining and logging the primary and cleanup errors.

### 5. Never recover from a finalization fault into Idle

The device-recovery timer must not clear a finalization failure. An interrupted recording is eligible to return to Idle only when finalization succeeded and both configured devices are healthy.

- Model finalization as explicit `pending`, `succeeded`, or `failed` state for the interrupted session.
- While finalization is pending, device health may be observed but the two-second admission hold cannot complete.
- If finalization fails before or during device recovery, transition to Out of service and cancel every pending recovery timer.
- A finalization failure remains Out of service even if the exact devices reconnect and stay healthy.
- `RETURN_TO_IDLE` must not be an unconditional transition from a generic error state. The reducer/event must prove that the current state is an eligible device-recovery state and all recovery gates passed.
- Simultaneous or closely ordered device interruption and append/finalization failure must have deterministic fault precedence: the storage/recording failure wins and remains Out of service.
- At the normal End timeout, return to Idle only after finalization succeeded. Pending becomes `Recording could not be finalized`; failed retains its already mapped Out-of-service reason.

### 6. Check the complete microphone recovery chain

Microphone recovery is healthy only when all of the following are true:

- The exact configured physical microphone is present.
- Its selected raw source track is live.
- The processed `MediaStreamDestination` audio track is live.
- The associated `AudioContext.state` is `running`.

Do not treat a live processed destination by itself as proof that the selected source is still usable. Preserve the current high-pass, gain, compressor, analyser, and destination order and continue recording the processed track.

### 7. Keep recovery notices separate from real Setup errors

The non-blocking recovered-partial notice must not occupy the same error slot or take precedence over current device, camera-health, microphone, AudioContext, or output-directory failures.

- Pass or render the recovery notice separately from blocking technical errors.
- Current blocking errors always determine whether Start Booth is enabled and which error text is shown.
- A recovery notice may remain visible alongside a current error only if the layout remains clear; it must never replace the error.

### 8. Keep technical details out of guest UI and log them at the source

- The guest Error screen DOM must contain only the concise mapped heading and instruction. Do not place technical details in a visually hidden element, `aria-label`, title, data attribute, or other guest-rendered DOM.
- Log filesystem and IPC failures in the Electron main process where they occur, including operation context and the original error.
- Log renderer-owned `MediaRecorder`, track, append-call, finalization-call, and AudioContext failures with `console.error` before mapping them to guest copy.
- Avoid duplicate logs for the same propagated failure where practical.
- Do not add telemetry, remote reporting, a diagnostics screen, or a new diagnostic IPC API.

## Bounded simplification

Cleanup is a required deliverable, not merely optional polish. Simplify code touched by the reliability work and remove code proven dead by current usage. When the corrected implementation fully supersedes an old branch, helper, type, test fixture, stylesheet block, or source file, delete the superseded implementation instead of retaining compatibility wrappers, alternate paths, commented-out code, or “just in case” abstractions.

Before deleting a symbol or file, search production code, tests, scripts, configuration, and preload/main/renderer boundaries for consumers. Ensure the replacement behavior has focused coverage, then make the deletion part of the same coherent commit or an immediately following cleanup commit. A source file with no remaining responsibility should be removed rather than left as an empty shell.

This removal authority applies to implementation artifacts inside the application. It does not authorize deletion of recordings, user settings, or verification evidence, and it does not authorize restoring or regenerating the obsolete prototypes removed before this baseline.

### Lifecycle state

Replace the parallel recovery fields (`recoveryKind`, `recoveryHeading`, `recoveryInstruction`, `trackIssue`, and loosely coordinated timers/finalization flags) with one discriminated recovery/fault state, or an equivalently cohesive model. Derive guest copy from the recovery/fault reason rather than storing multiple strings that can disagree.

Route admission, device interruption, recorder stop, finalization result, two-second health hold, and End timeout through explicit reducer events where doing so removes impossible combinations. Keep side effects in hooks/effects and keep the reducer pure. This is a local state-model cleanup, not permission to rewrite the entire `App` or add a state-machine library.

Consolidate identical recorder error callbacks and repeated recovery-notice formatting when a small helper makes ownership clearer.

### Proven dead code

After confirming there are no runtime references, remove at least:

- The obsolete `data-guest-transition` CSS selectors and `guest-shutter` keyframes. The application uses `data-crt-transition`, and the legacy pseudo-elements are disabled.
- The unused `RecordingSession.mimeType` field.
- The unused audio-engine `contextRef` if no live consumer remains after recovery readiness is implemented.

Also remove any old parallel recovery branches, stale action variants, props, compatibility helpers, tests, and types made unreachable by the cohesive recovery/fault model. Do not preserve two ways to perform the same lifecycle transition.

Do not broadly clean or restyle the stylesheet. Do not change animations, guest copy beyond the mappings in the reliability contracts, responsive behavior, Idea Bank behavior, or layout without explicit evidence and visual verification.

## Required automated coverage

Tests must exercise behavior, not just isolated helper return values. Use the existing Vitest setup, focused fakes, and the current lightweight React renderer dependency where hook/component lifecycle coverage is necessary. Do not add Playwright, a browser farm, a state-machine package, or another heavy test framework for this contract.

### Recorder controller

Add deterministic tests proving:

- The main-process file session opens before `MediaRecorder.start()`.
- Non-empty chunks are converted and appended once, in sequence, without constructing a final whole-recording Blob.
- Finalization waits for the final `dataavailable` conversion and append.
- Manual Finish transitions to Wrapping and completes the recording exactly once.
- Maximum duration uses the latest stop/transition callback, transitions to Wrapping, and completes the recording exactly once.
- Callback-prop identity changes do not stop or abandon an active recorder.
- Selected tracks becoming unavailable while `startRecordingFile` is pending prevents `MediaRecorder.start()` and abandons the zero-byte session once.
- A selected source-track interruption finalizes an incomplete recording and enters exact-device recovery.
- Append, recorder, and finalization errors stop once and enter Out of service.
- Wrapping and End can render while successful finalization remains pending, but End cannot admit a new guest until success.

Use fake timers deliberately and flush pending Blob conversions, IPC promises, and recorder events so the tests do not pass because work remained unobserved.

### Recording storage

Add focused main-process tests proving:

- A missing explicit/persisted output path is not created during validation, start, or recovery.
- The default output folder is created only for a fresh settings installation with no persisted settings.
- A write fake that writes bytes and then throws leaves the actual non-empty partial on disk even when the in-memory counter did not advance.
- A truly zero-byte abandoned partial is deleted after a filesystem size check.
- `ENOSPC` maps to `Storage is full`.
- `EACCES`, `EROFS`, `ENOENT`, and `EIO` map to `Output folder unavailable` with the correct restart instruction.
- A missing recovery directory maps to output unavailable, while a found partial that cannot be renamed maps to incomplete-recording recovery failure.
- Start/append/finalize/abandon protocol validation and sequence enforcement still work.

Use temporary directories with explicit paths. Never point destructive tests at a home directory, mount root, or real recording directory.

### Devices and recovery

Add reducer/hook tests proving:

- `default` and `communications` microphones are excluded, cannot satisfy exact presence, and are never requested as selected sources.
- A persisted reserved microphone ID is treated as unconfigured without choosing a replacement.
- Exact camera and physical microphone IDs are requested with no fallback.
- Microphone recovery requires the live exact raw source, live processed destination, and running AudioContext.
- The two-second healthy hold resets if either device becomes unhealthy.
- Pending finalization blocks return to Idle.
- Failed finalization can never return to Idle, including after a healthy-device timeout event.
- Device interruption followed by append/finalization failure remains Out of service.
- Successful incomplete finalization plus continuously healthy exact devices returns to a fresh Idle state after two seconds.

### Setup and error presentation

Add focused tests proving:

- A recovered-partial notice does not mask a current device, audio, camera-health, or output error.
- Blocking errors keep Start Booth disabled.
- Guest-visible and accessibility-tree Error screen output contains only the concise heading and instruction and does not contain technical details.

Consolidate redundant tests when they exercise the same constraint object, but do not delete coverage solely to reduce the test count.

## Packaged Linux and hardware verification

Run this matrix against the packaged application on the intended Linux booth using the actual wedding-day camera, microphone, and output device. Record commands, timestamps, selected device labels/IDs, observed UI states, output filenames, durations, codecs, and pass/fail evidence in `.tasks/`.

1. Select the named physical wedding microphone. Confirm `Default`, `default`, and `Communications` aliases are absent or disabled and cannot be persisted as the selected microphone.
2. Set maximum duration to 10 seconds for the test, record without pressing Finish, and confirm automatic Recording -> Wrapping -> End -> Idle. Verify the resulting complete file contains playable video and audio.
3. Record another message and press Finish. Confirm Wrapping begins immediately and the complete file remains playable.
4. Keep another camera connected, unplug only the selected camera during Ready and during Recording, and confirm there is no fallback. Reconnect the exact camera and confirm recovery occurs only after it is healthy for two continuous seconds. The interrupted recording must be preserved as incomplete.
5. Keep another microphone connected, unplug only the selected microphone during Ready and during Recording, and confirm there is no fallback. Reconnect the exact microphone and confirm the raw source, processed destination, and running AudioContext gates all pass before recovery.
6. During a controlled device interruption, inject or otherwise safely simulate finalization failure. Confirm exact-device reconnection never returns the booth to Idle and the storage/recording Out-of-service screen remains.
7. Select a disposable test output folder, then rename it or unmount its disposable removable volume. Confirm validation and recording do not recreate the missing path and show `Output folder unavailable`. Do not perform this test against real wedding recordings or an active production mount.
8. Safely simulate full, read-only/denied, and I/O-failure output cases. Confirm the exact concise mappings and preservation behavior.
9. Force-close the application after non-empty chunks have been written. Relaunch and confirm the partial is preserved as a visible collision-safe incomplete recording.
10. Run the recording verifier on the new complete short recordings and inspect one manually for synchronized video and audio. Historical known-bad prototype recordings do not make a newly created recording acceptable.
11. Leave the packaged booth in normal preview for at least ten minutes and perform several recordings. Confirm memory remains bounded, the selected devices remain exact, and subsequent guests can record only after prior finalization succeeds.

Restore the production maximum duration and settings after the test. Do not claim this contract complete if the intended hardware matrix was not run; report it as the remaining blocker.

## Required automated verification

Run and report:

```bash
npm run lint
npm run typecheck
npm test
npm run package
npm run make
npm run verify:recordings
npm audit --omit=dev
npm audit
git diff --check
```

- `npm run make` is expected to require the host `zip` executable for the Linux ZIP maker. Install/provide that host tool or report the exact packaging blocker; a successful `npm run package` does not replace distributable verification.
- Report production and full audit results separately. Do not run `npm audit fix --force` and do not perform unrelated Electron Forge dependency upgrades. Existing development-only advisories are outside scope unless this contract introduced or worsened them.
- If the verifier includes historical files, report the aggregate result and the result for every file created by this contract separately.

## Out of scope

- Guest visual redesign, copywriting pass, new transitions, or Idea Bank changes.
- Cloud upload, database, recording queue, secondary spool folder, retry UI, organiser shortcut, or an in-app exit-to-Setup route.
- Whole-file buffering, whole-Blob save IPC, or removal of sequence enforcement.
- Changing the approved video/audio processing constraints merely to make a test pass.
- A new state-management, event-bus, filesystem abstraction, telemetry, or end-to-end testing framework.
- Broad CSS cleanup, dependency modernization, audit-driven force upgrades, or changes to unrelated prototype/task artifacts.
- Treating physical hardware verification as optional because mocks pass.

## Suggested implementation order

1. Confirm the `b3c10ae` baseline regression test remains green, then add failing recorder lifecycle tests and fix current-callback, maximum-duration, post-open track validation, and idempotent stop behavior.
2. Add failing storage tests, then fix authoritative-path validation, actual-size preservation, error mapping, and main-process logging.
3. Add failing device/reducer tests, then fix pseudo-device filtering and cohesive recovery/finalization admission state.
4. Separate Setup notices from errors and remove technical details from the guest DOM with tests.
5. Remove only the proven dead fields/CSS and consolidate local duplication.
6. Run all automated verification, build the distributable, then run and record the packaged hardware matrix.

Keep commits small and reviewable, with relevant tests green at each boundary. Do not hide incomplete behavior behind a large final refactor.

## Acceptance criteria

This contract is complete only when all of the following are true:

- A maximum-duration recording automatically reaches Wrapping and produces one finalized complete file.
- Changing React callback identities cannot clean up or strand an active recording.
- Synthetic microphone aliases cannot be selected, persisted as valid, requested, or accepted as the exact microphone.
- Missing selected output paths are never recreated during validation, recording, or recovery.
- A partially written file is preserved based on actual on-disk size even when its write promise rejects.
- Device recovery cannot clear pending or failed finalization and cannot admit another guest after a storage/recording fault.
- Microphone recovery proves the exact raw and processed tracks plus the running AudioContext.
- Recovery notices never mask blocking errors, and technical details are absent from the guest DOM.
- Focused automated tests cover all required races and error precedence.
- Lint, typecheck, tests, production package, diff check, and production dependency audit pass; any environment-only make blocker and full development audit findings are explicitly reported.
- The packaged application passes the complete physical Linux/hardware matrix with evidence.
- No unrelated artifact or change is included in the implementation commits.

## Final handoff

Provide:

- The ordered commit list with a one-line purpose for each commit.
- The exact automated commands and results.
- The packaged hardware-verification evidence and recording-verifier results for newly created files.
- Any remaining blocker or unverified condition stated plainly.
- A final `git status --short` proving unrelated artifacts were left untouched and no implementation work was accidentally omitted.
