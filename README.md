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
3. Speak while watching the microphone meter.
4. Confirm the mirrored 16:9 camera preview and active resolution.
5. Choose an output folder, or use the default `~/Videos/Wedding Message Booth` path.
6. Set the maximum recording duration from 10 to 600 seconds. The default is 120 seconds.
7. Select `Start Booth` after the output folder validates successfully.

Selected device IDs, audio processing options, output directory, and maximum duration are stored as JSON in Electron's application data directory.

## Guest flow and kiosk control

The guest flow is:

```text
Setup -> Start -> Ready -> Recording -> Thank you -> Start
```

The warm start screen introduces the video booth and uses an `L&A` token as the single start control. The token advances to the teal camera screen, where the guest checks their framing and microphone level. Recording begins only after they select `I'm ready`. The flow has no guest-facing back action.

During recording, the guest sees the remaining time, microphone feedback, and a Finish control. The saved-message screen confirms success and returns to Start after five seconds.

The preview is mirrored only with CSS, while saved WebM video is unmirrored. Recordings contain tracks from the separately selected webcam and microphone. Camera and microphone streams are managed independently, so changing a microphone or audio-processing setting does not restart the camera preview.

The organiser shortcut is:

```text
Ctrl + Shift + Alt + Q
```

The shortcut exits kiosk mode and returns to Setup. If a recording is active, it is finalised and handed to the main-process save queue before the renderer remains in Setup.

## Storage

Recordings are saved as uniquely named WebM files in the selected output directory. The Electron main process owns directory validation, settings persistence, filename generation, and a sequential in-memory save queue. Normal disk writes do not block the End screen or the next guest session.

Save failures are logged by the main process and shown as technical setup errors when the organiser returns to Setup. Full crash recovery across application restarts is outside this prototype.

## Known prototype limitations

- The camera, microphone, device-switch, recording, and local-save paths have been exercised on development hardware. Reconnect, long repeated-session, and event-day testing still need to be completed on the intended kiosk hardware.
- Recordings remain WebM. There is no MP4 conversion, playback, retake, delete, gallery, upload, or backup flow.
- Save failures are retained in the running process where possible, but there is no crash recovery after the application exits.
- The organiser shortcut is handled by the Electron window and is not a system-wide global shortcut.
