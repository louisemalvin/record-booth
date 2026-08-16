# Harden unattended recording, storage, and exact-device recovery

## Goal

Make the current booth implementation reliable for unattended wedding-day use without changing its approved guest presentation. Record video incrementally to the organiser-selected local folder, keep the post-recording flow moving while finalization completes, preserve interrupted data, recover automatically when the exact selected camera or microphone is reconnected, and show concise out-of-service reasons when automatic recovery is impossible.

This is a reliability and simplification task. The current implementation is the behavioral and visual source of truth except where this contract explicitly replaces storage, device-recovery, error, or organiser-shortcut behavior. Older task documents and README statements do not override this contract.

## Non-negotiable product decisions

- The organiser chooses one exact camera and one exact microphone in Setup.
- Persist and reopen those exact device IDs. Never substitute the system default, the first enumerated device, or any other device.
- An empty device ID means unconfigured, not “use default.” Setup must require an explicit camera and microphone selection before Start Booth is enabled.
- If an exact selected device disappears, ask for that device to be reconnected. Reconnecting it must recover the booth automatically without restarting the application.
- The selected output folder is authoritative. `~/Videos/Wedding Message Booth` remains only the default folder.
- Record directly into the selected folder. Do not introduce a second spool directory or copy recordings between folders.
- Write recording chunks continuously while recording. Recording duration must not cause whole-file accumulation in renderer or main-process memory.
- The Thank You flow is allowed to begin while final file synchronization and rename finish in the background.
- Keep every non-empty interrupted or abandoned partial recording. Never silently delete recorded bytes.
- Device faults are automatically recoverable. Storage and recorder faults are out-of-service faults and require relaunching into Setup after the cause is fixed.
- There is no organiser keyboard shortcut, hidden organiser panel, or in-app exit-to-setup route. Closing and reopening the app is the organiser recovery path; every launch starts in Setup.
- The current guest UI, current 15-second ending countdown, current wrapping presentation, and current Idea Bank behavior are canonical.
- The Idea Bank owns its own state and behaves the same in Ready and Recording. Do not hide, reset, freeze, lock, or otherwise make it mode-aware when Ready changes to Recording. Preserve the current whole-rail behavior during Wrapping.

## Canonical guest state flow

Normal flow:

```text
Setup -> Idle -> Ready -> Recording -> Wrapping -> End -> Idle
```

There is no guest-visible blocking Saving state. Finalization begins when recording stops and continues during Wrapping and End.

Fault flow:

```text
Any guest state -> Recovering exact device -> Idle
Any guest state -> Out of service
```

- `Recovering exact device` is used only for a disconnected or unavailable selected camera/microphone and for a stalled selected camera that is being reopened.
- `Out of service` is used for storage exhaustion, unavailable/unwritable output, unrecoverable recording/encoder failure, or finalization failure.
- If a device fault occurs during Recording, stop the recorder, preserve and finalize the available data as an incomplete recording, show the device-specific recovery screen, and recover to Idle only after the exact configured camera and microphone are healthy again.
- A device recovery never resumes the interrupted guest recording. It returns to a fresh Idle state.

## Incremental recording storage design

Replace the current whole-Blob save handoff and in-memory `RecordingStore` queue with a single-session incremental writer owned by the Electron main process.

### File lifecycle

1. Before `MediaRecorder.start()` is called, ask the main process to create and exclusively open a unique hidden partial file inside the selected output directory.
2. Use this partial filename shape:

   ```text
   .message-<safe ISO timestamp>-<uuid>.webm.part
   ```

3. Start `MediaRecorder` only after the main process confirms that the file is open and writable.
4. Keep the existing one-second MediaRecorder timeslice.
5. For every non-empty `dataavailable` Blob, convert only that Blob to an `ArrayBuffer` and append it to the open main-process session in sequence.
6. Do not retain previously appended chunks in the renderer. Do not build a final Blob or whole-recording ArrayBuffer.
7. The main process writes each chunk immediately to the existing open file handle. It must not copy or retain the complete recording in memory.
8. On a normal stop, await the final `dataavailable` append, sync the file, close it, and atomically rename it to:

   ```text
   message-<safe ISO timestamp>-<uuid>.webm
   ```

9. On a device interruption or recoverable recorder stop, perform the same ordered append/sync/close sequence and rename the file to:

   ```text
   message-<safe ISO timestamp>-<uuid>-incomplete.webm
   ```

10. Never overwrite an existing file. Generate collision-safe names and use exclusive creation.

### Ordering and backpressure

- Give every recording session a main-process-generated UUID session ID.
- Give each appended chunk a zero-based monotonically increasing sequence number.
- The main process must reject a missing, duplicate, or out-of-order sequence number.
- Serialize Blob-to-ArrayBuffer conversion and IPC append calls through one promise chain so asynchronous conversion cannot reorder chunks.
- Keep at most the currently converting chunk and the currently writing chunk in application-owned memory.
- If any append rejects, stop the recorder once, retain the partial file, and enter Out of service with the mapped storage or recording reason.
- Multiple active recording sessions are forbidden. `startRecordingFile` must reject while another session is still open.

### Required typed preload API

Replace `saveRecording` and `retryFailedRecordings` with these narrow methods and matching shared types:

```ts
type RecordingCompletionKind = 'complete' | 'incomplete';

interface StartRecordingFileRequest {
  mimeType: string;
  startedAt: string;
}

interface StartRecordingFileResult {
  sessionId: string;
}

interface FinalizeRecordingFileRequest {
  sessionId: string;
  durationMs: number;
  completion: RecordingCompletionKind;
}

interface FinalizeRecordingFileResult {
  filename: string;
}

interface RecoverIncompleteRecordingsResult {
  recoveredCount: number;
  deletedEmptyCount: number;
}

interface RecordingFileAPI {
  startRecordingFile(request: StartRecordingFileRequest): Promise<StartRecordingFileResult>;
  appendRecordingChunk(
    sessionId: string,
    sequence: number,
    data: ArrayBuffer
  ): Promise<void>;
  finalizeRecordingFile(
    request: FinalizeRecordingFileRequest
  ): Promise<FinalizeRecordingFileResult>;
  abandonRecordingFile(sessionId: string): Promise<void>;
  recoverIncompleteRecordings(): Promise<RecoverIncompleteRecordingsResult>;
}
```

- The renderer must not pass an output path. The main process uses the currently persisted settings as the authority.
- Validate every IPC argument at runtime in the main process.
- Accept only non-empty binary chunks and the selected supported WebM MIME types.
- `abandonRecordingFile` must best-effort sync and close the active handle, leave every non-empty partial in place, delete only a zero-byte partial, and clear the active session so the process can exit cleanly.
- Call `abandonRecordingFile` after an append/protocol failure when normal incomplete finalization cannot succeed.
- `recoverIncompleteRecordings` uses the currently persisted output directory, never a renderer-supplied path.
- Remove the old whole-recording payload, save queue, retained failed-recording queue, retry IPC, and related callbacks after the incremental writer is covered by tests.

### Background finalization semantics

- Stopping the recorder immediately transitions the UI into the existing Wrapping presentation; do not wait for `finalizeRecordingFile` before showing Wrapping or End.
- Continue finalization asynchronously while Wrapping and End render.
- Start the existing 15-second End countdown on entry to End, independent of finalization latency.
- If finalization succeeds, make no guest-visible change.
- If finalization fails at any time, transition immediately to Out of service with the mapped concise reason.
- At countdown completion, return to Idle only if finalization succeeded.
- If finalization is still pending when the countdown reaches zero, show `Recording could not be finalized — restart the booth` and enter Out of service. Do not admit another guest with an unresolved recording session.

## Abandoned partial-file recovery

Recover app-owned partials in the selected output directory whenever settings load and before Start Booth validation succeeds.

- Scan only filenames matching the exact app-owned hidden partial pattern.
- Delete a matching partial only when its size is exactly zero bytes.
- Rename every non-empty matching partial to a collision-safe visible incomplete name:

  ```text
  message-<original timestamp>-<original uuid>-incomplete.webm
  ```

- Never overwrite an existing incomplete file; add a new UUID suffix if the target already exists.
- Sync the directory after recovery renames where supported.
- Report the count of recovered incomplete files in Setup as a non-blocking plain-language notice.
- If a non-empty partial cannot be preserved or renamed, block Start Booth and show `An incomplete recording could not be recovered` with the filesystem error appended for the organiser.
- The normal recording verifier is allowed to flag an incomplete WebM as unreadable. Preservation is more important than pretending the file is complete.

## Exact-device selection and recovery

### Setup

- Keep named camera and microphone selectors.
- Add an explicit disabled placeholder option: `Select a camera` and `Select a microphone`.
- Do not treat an empty ID as a request for the system default.
- The existing temporary permission bootstrap may open and immediately stop the OS-default camera/microphone in Setup solely to obtain permission and labelled enumeration. It must never become the preview, persisted selection, or recording source.
- Do not replace a missing stored ID with the first enumerated device.
- When a stored ID is unavailable, retain it in settings and show `Selected camera unavailable` or `Selected microphone unavailable` until the organiser selects another exact device.
- Start Booth remains disabled until both exact IDs are non-empty, both exact devices are present, the camera has produced healthy decoded frames, the processed microphone stream is ready, the AudioContext is running, and the output directory validates.

### Guest-mode disconnection

- Listen to both selected source-track `ended` events and `navigator.mediaDevices.devicechange`.
- Never fall back to another device.
- Never switch to compatibility resolution or lower the selected camera resolution as a recovery strategy.
- If the camera disappears, show:

  ```text
  Camera disconnected
  Reconnect the selected camera. The booth will resume automatically.
  ```

- If the microphone disappears, show:

  ```text
  Microphone disconnected
  Reconnect the selected microphone. The booth will resume automatically.
  ```

- On every `devicechange` while recovering, re-enumerate devices.
- Reopen only when the configured exact device ID is present again.
- For camera recovery, require a live exact-device track and the existing decoded-frame health threshold.
- For microphone recovery, require a live exact-device source track, a live processed destination track, and `AudioContext.state === 'running'`.
- Once both configured devices are healthy, hold the healthy state for two continuous seconds, then automatically return to Idle.
- If either device fails again during the two-second hold, cancel the hold and remain on the recovery screen.

### Camera stall without device removal

- Count decoded frames using `requestVideoFrameCallback` when supported.
- Use `timeupdate` only as the fallback when frame callbacks are unavailable; never feed both into the same health sample.
- On a detected stall or severe low frame rate, make one reopen attempt using the same exact device and normal configured constraints.
- If the reopened exact camera becomes healthy, return to the prior non-recording state or complete interrupted-recording handling as applicable.
- If the reopen fails or the same stream stalls again, show:

  ```text
  Camera feed stopped
  Reconnect the selected camera. The booth will resume automatically.
  ```

- Do not retain rolling attempt counters, cooldown branches, or compatibility-mode fallback.

## Audio readiness

- Preserve the current processing order and values: selected raw microphone -> 80 Hz high-pass -> configured gain -> compressor -> analyser and MediaStream destination.
- Continue recording the processed destination track, never the raw microphone track.
- Continue avoiding speaker monitoring.
- `isReady` must require `AudioContext.state === 'running'`, not merely the existence of a live destination track.
- Observe AudioContext state changes. A suspended, interrupted, or closed context is not ready.
- Resume the context from organiser/guest interaction where permitted, but do not ignore resume failures.
- Do not change the current guest microphone-meter visuals or make microphone level a recording gate.

## Out-of-service behavior

Replace the generic error-only presentation with a concise visible reason. Keep the current visual language; do not add diagnostics, menus, or organiser controls.

Map errors to these guest-visible messages:

| Condition | Heading | Instruction |
| --- | --- | --- |
| Camera exact device missing | `Camera disconnected` | `Reconnect the selected camera. The booth will resume automatically.` |
| Microphone exact device missing | `Microphone disconnected` | `Reconnect the selected microphone. The booth will resume automatically.` |
| Camera decoded frames remain unhealthy | `Camera feed stopped` | `Reconnect the selected camera. The booth will resume automatically.` |
| `ENOSPC` | `Storage is full` | `Restart the booth after freeing space.` |
| Output missing, read-only, denied, or I/O failure | `Output folder unavailable` | `Restart the booth and check the selected folder.` |
| MediaRecorder or incremental writer protocol failure | `Recording failed` | `Restart the booth before recording another message.` |
| Finalization still pending at End timeout | `Recording could not be finalized` | `Restart the booth before recording another message.` |

- Device error screens are live recovery screens and auto-exit only after exact-device health is restored.
- Storage and recording error screens do not auto-exit.
- Do not discard reducer error details. Pass the mapped heading and instruction into the rendered error screen.
- Log the full technical error in the main process, while keeping guest-visible copy brief.

## Remove organiser shortcut behavior

- Remove `Ctrl + Shift + Alt + Q` handling from the Electron window.
- Remove `src/main/kiosk.ts` if entering kiosk can be represented directly without leaving unused exit helpers; otherwise keep only the enter-kiosk function.
- Remove the exit-kiosk IPC channel, preload API, renderer listener, shortcut copy, and related tests/docs.
- Keep entering kiosk mode from Setup.
- Do not add a replacement shortcut or button.
- Application launch always initializes the renderer in Setup, as it does now.

## Required simplification and cleanup

Perform cleanup only after the new behavior is tested. Do not change approved visuals while cleaning.

- Delete unused `ReadyScreen.tsx`, `RecordingScreen.tsx`, `SavingScreen.tsx`, and `idle/SimpleFrame.tsx` after confirming no imports remain.
- Delete the unused `src/preload/types.ts` re-export if no consumer exists.
- Remove the unused `MicrophoneMeter` compact branch if it remains unreferenced.
- Remove unused per-kind loading fields from `useMediaStreams` if no caller consumes them.
- Remove `CLEAR_ERROR`, unused saved filename state, dead whole-recording retry refs, and other state that becomes unreachable after the new flow.
- Remove obsolete CSS selectors belonging only to deleted components and superseded guest/prompt layouts.
- Consolidate repeated current selectors into one base rule plus intentional responsive/reduced-motion overrides.
- Preserve the current computed appearance at all supported viewport sizes.
- Remove the hidden, unused Illustrator layer from `la-logo.svg`; preserve the visible logo geometry and color exactly.
- Do not redesign the Idea Bank, End screen, machine shell, coin, Setup, microphone meter, or camera composition.

## Tests required

Add focused automated coverage for all of the following:

### Incremental writer

- Opens a hidden partial exclusively in the selected output directory.
- Rejects invalid MIME types, empty chunks, unknown sessions, concurrent sessions, and out-of-order/duplicate sequences.
- Writes sequential chunks into the correct byte order.
- Finalizes a normal session only after file sync/close and atomic rename.
- Finalizes an interrupted session with `-incomplete.webm`.
- Leaves no `.part` after successful normal or interrupted finalization.
- Maps `ENOSPC`, permission, missing-folder, read-only, and generic I/O errors correctly.
- Never overwrites an existing recording.

### Partial recovery

- Deletes only zero-byte app-owned partials.
- Preserves and renames every non-empty app-owned partial.
- Ignores unrelated `.part` files.
- Handles target-name collisions without overwrite.
- Blocks Start Booth if a non-empty partial cannot be preserved.

### Recorder controller

- Opens the main-process session before starting MediaRecorder.
- Sends every non-empty chunk once and in order.
- Does not retain already appended chunks.
- Waits for the final append before finalization.
- Uses `complete` for normal/manual/maximum-duration stops.
- Uses `incomplete` for camera or microphone interruption.
- Stops once and reports Out of service after an append or finalize failure.
- Allows Wrapping and End rendering while finalization is pending.
- Prevents End -> Idle when finalization is pending or failed.

### Exact devices and recovery

- Empty device IDs are unconfigured and never request the default device.
- Missing saved IDs are not replaced by the first enumerated device.
- A disconnected exact camera or microphone never falls back to another device.
- Reappearance of the exact ID reopens only that device.
- Recovery requires two continuous healthy seconds before Idle.
- Camera frame health uses frame callbacks and `timeupdate` mutually exclusively.
- A camera stall gets one exact-device reopen attempt and no compatibility fallback.
- Audio readiness is false while AudioContext is not running.

### UI and state

- Normal flow is Setup -> Idle -> Ready -> Recording -> Wrapping -> End -> Idle.
- End begins without waiting for file finalization.
- Each error condition renders the exact heading and instruction from this contract.
- Device errors recover automatically; storage/recorder errors do not.
- The Idea Bank remains mounted and self-managed across the Ready -> Recording transition and receives no recording-mode behavior prop.
- No organiser shortcut or exit-kiosk bridge remains.

## Manual verification required

Use the intended Linux laptop, selected camera, selected microphone, and a packaged build.

1. Select explicit named devices and an explicit writable output directory.
2. Confirm no system-default or first-device fallback occurs.
3. Record a normal short clip and verify its audio/video streams with `npm run verify:recordings`.
4. Record for at least ten minutes and confirm renderer/main memory does not grow by approximately the full recording size or spike at Finish.
5. Confirm Thank You begins while finalization completes and the file becomes the final `.webm` before End returns to Idle.
6. Unplug/reconnect the selected camera in Ready; confirm the exact reason, exact-device reopen, two-second health hold, and automatic Idle recovery.
7. Repeat for the selected microphone.
8. Unplug camera and microphone separately during Recording; confirm an `-incomplete.webm` is preserved and the booth recovers only after the exact device returns.
9. Keep another camera/microphone connected during those tests and confirm the booth never switches to it.
10. Force-close during Recording, reopen, and confirm the non-empty hidden partial becomes a visible `-incomplete.webm` while the app starts in Setup.
11. Force-close after Finish but before rename, reopen, and confirm the partial is preserved the same way.
12. Test an unavailable/read-only output folder and injected `ENOSPC`; confirm the exact storage reason and no admission of another guest.
13. Run the full normal flow after every recovery test.

## Automated verification commands

Run and record the outcome of:

```bash
npm run typecheck
npm run lint
npm test
npm run package
git diff --check
```

Run `npm run make` when the host has the external `zip` executable installed. A missing host `zip` remains an environment failure, not an application failure.

## Out of scope

- Cloud upload, networking, accounts, analytics, or remote monitoring.
- A second spool/copy destination.
- Automatic substitution of camera or microphone devices.
- Playback, retake, delete, gallery, or editing UI.
- A hidden organiser panel, organiser shortcut, or in-app return-to-Setup control.
- Guest-facing technical diagnostics.
- Changes to prompt content or Idea Bank behavior.
- Changes to the approved guest visual design, coin animation, machine shell, typography, or current timing.
- MP4 conversion.

## Acceptance criteria

- Recording memory use is bounded by a small number of chunks rather than total recording duration.
- Every chunk is written once and in order to the organiser-selected folder.
- Normal files are synced and atomically renamed to `.webm`.
- Interrupted and abandoned non-empty recordings are always preserved as `-incomplete.webm`.
- Thank You is not blocked by normal finalization latency, but another guest is never admitted with unresolved finalization.
- Exact selected devices are the only devices ever opened after Setup.
- Reconnecting an exact selected device restores the booth automatically without relaunch.
- Missing devices, bad camera frames, storage faults, and recorder faults display the exact concise reason specified here.
- The current Idea Bank and guest presentation remain unchanged.
- The organiser shortcut and obsolete save/retry architecture are gone.
- Dead components and superseded CSS are removed without visual regression.
- All automated checks pass and the packaged hardware verification succeeds.

## Implementation order

1. Add shared incremental-writer types and the new narrow IPC/preload API.
2. Replace the main-process whole-recording queue with the tested session writer and partial recovery.
3. Refactor `useRecorder` to append ordered timeslice chunks and finalize asynchronously.
4. Simplify the reducer/App flow by removing the blocking Saving state while preserving Wrapping and End presentation.
5. Enforce explicit exact-device selection and implement reason-specific reconnect recovery.
6. Correct camera frame health and AudioContext readiness.
7. Replace generic error rendering and remove organiser shortcut behavior.
8. Add all focused tests, then remove dead components/state/CSS/assets.
9. Run automated checks, package, and perform the full hardware verification matrix.

## Handoff requirement

Do not mark this task complete based only on lint, typecheck, unit tests, or a development build. Completion requires a packaged-app test with real camera/microphone hardware, a ten-minute recording memory observation, verified normal audio/video output, exact-device unplug/reconnect tests, and force-close partial recovery evidence.
