# Wedding Message Booth

Offline-first Linux desktop prototype for recording short wedding guest video messages with a selected webcam and a separate USB microphone.

## Requirements

- Linux with a working webcam and microphone
- Node.js and npm
- A desktop session with permission to access camera, microphone, and the selected output folder
- The `zip` command if building the Forge ZIP distributable with `npm run make`

Chromium media permissions are requested when the app starts. On Linux, check the desktop session, PipeWire or PulseAudio configuration, and device permissions if a device is not listed.

## Install and run

```bash
npm install
npm start
```

The app does not require an internet connection after npm dependencies have been installed.

## Development commands

```bash
npm test
npm run lint
npm run typecheck
npm run package
npm run make
```

`npm run make` produces a Linux ZIP distributable using Electron Forge. A Debian maker can be added on a packaging machine that provides `dpkg` and `fakeroot`.

## Setup

1. Start the app and grant temporary camera and microphone access if requested.
2. Select the webcam and microphone independently.
3. Speak at guest distance while watching the processed microphone meter.
4. Adjust microphone gain until normal speech reads `Voice level is good` without clipping.
5. Confirm the mirrored 16:9 camera preview and active resolution.
6. Choose an output folder, or use the default `~/Videos/Wedding Message Booth` path.
7. Set the maximum recording duration from 10 to 600 seconds. The default is 120 seconds.
8. Select `Start Booth` after the output folder validates successfully.

Selected device IDs, audio processing options, microphone gain, output directory, and maximum duration are stored as JSON in Electron's application data directory.

## Guest flow and kiosk control

The guest flow is:

```text
Setup -> Start -> Ready -> Recording -> Saving -> Thank you -> Start
```

The warm start screen introduces the video booth and uses an `L&A` token as the single start control. The token advances to the camera viewfinder, where the guest checks framing and speaking level. Recording begins with the red recording control. The flow has no guest-facing back action.

During recording, the guest sees the remaining time, microphone feedback, and a Finish control. A short Saving state holds the flow until the final file is durably written. The saved-message screen then confirms success and returns to Start after five seconds.

The preview is mirrored only with CSS, while saved WebM video is unmirrored. Recordings combine the selected camera track with the processed microphone track. The audio engine applies an 80 Hz high-pass filter, configurable input gain, compression, and dBFS metering without monitoring sound through the speakers. Camera and microphone source streams remain independent.

The mounted camera preview watches decoded frame delivery. A stalled or ended camera gets a bounded reopen attempt, while repeated failures move the booth to an organiser recovery path. Capture defaults to 1280 x 720 at up to 30 fps and prefers VP8 to reduce sustained kiosk encoding load.

The organiser shortcut is:

```text
Ctrl + Shift + Alt + Q
```

The shortcut exits kiosk mode and returns to Setup. If a recording is active, it is finalised and handed to the main-process save queue before the renderer remains in Setup.

## Storage

Recordings are saved as uniquely named WebM files in the selected output directory. The Electron main process owns directory validation, settings persistence, filename generation, and a sequential in-memory save queue. Each recording is written to a temporary file, synced, and atomically renamed before the success screen appears.

Save failures are logged by the main process, retained in memory while the process remains open, and routed to an organiser-visible error instead of a false success screen. After the organiser fixes or changes the output folder, `Start Booth` retries retained recordings before admitting another guest. Full crash recovery across application restarts remains outside this prototype.

The full hardware soak, microphone calibration, storage fault, and event-day procedure is in [docs/event-day-reliability.md](docs/event-day-reliability.md).

## Known prototype limitations

- Hardware-specific camera, USB, acoustic, thermal, and long-session behavior must still pass the documented soak on the intended event laptop.
- Recordings remain WebM. There is no MP4 conversion, playback, retake, delete, gallery, upload, or backup flow.
- Save failures are retained in the running process where possible, but there is no crash recovery after the application exits.
- The organiser shortcut is handled by the Electron window and is not a system-wide global shortcut.
