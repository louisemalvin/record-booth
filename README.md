# Wedding Message Booth

Offline-first Linux desktop prototype for recording short wedding guest video messages with a selected webcam and a separate USB microphone.

## Requirements

- Linux with a working webcam and microphone
- Node.js and npm
- A desktop session with permission to access camera, microphone, and the selected output folder
- `dpkg`, `fakeroot`, and `zip` when building distributables with `npm run make`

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

`npm run make` produces both an installable Debian package and a portable Linux ZIP under `out/make`. Build the package on Linux with `dpkg`, `fakeroot`, and `zip` installed.

Install the generated package on Debian, Ubuntu, or another Debian-based system:

```bash
sudo apt install ./out/make/deb/x64/record-booth_1.0.0_amd64.deb
```

The package adds Wedding Message Booth to the desktop application menu. Uninstall it with `sudo apt remove record-booth`.

## Setup

1. Start the app and grant temporary camera and microphone access if requested.
2. Select the exact named webcam and microphone independently. Empty or unavailable selections never fall back to a system default.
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
Setup -> Idle -> Ready -> Recording -> Wrapping -> Thank you -> Idle
```

The warm start screen introduces the video booth and uses an `L&A` token as the single start control. The token advances to the camera viewfinder, where the guest checks framing and speaking level. Recording begins with the red recording control. The flow has no guest-facing back action.

During recording, the guest sees the remaining time, microphone feedback, and a Finish control. Wrapping and Thank You begin immediately while the final file syncs and renames in the background. The 15-second ending countdown returns to Idle only after finalization succeeds.

The preview is mirrored only with CSS, while saved WebM video is unmirrored. Recordings combine the selected camera track with the processed microphone track. The audio engine applies an 80 Hz high-pass filter, configurable input gain, compression, and dBFS metering without monitoring sound through the speakers. Camera and microphone source streams remain independent.

The mounted camera preview watches decoded frame delivery. A stalled camera gets one reopen attempt using the same exact device and configured capture profile. A disconnected camera or microphone shows a concise reconnect message and returns to Idle after both exact devices are healthy for two continuous seconds. No device fallback is used.

There is no organiser keyboard shortcut or in-app exit route. Closing and reopening the application is the organiser recovery path, and every launch starts in Setup.

## Storage

Recordings are saved as uniquely named WebM files in the selected output directory. Before recording starts, the Electron main process opens a hidden `.webm.part` file. Each one-second chunk is appended immediately in sequence; the renderer never builds a whole-recording Blob and the main process never queues complete recordings in memory. Normal files are synced and atomically renamed to `.webm`; interrupted files use `-incomplete.webm`.

On launch, app-owned non-empty partials are preserved as visible `-incomplete.webm` files and zero-byte partials are removed. Storage and recorder failures show a concise out-of-service reason and require restarting the booth after the cause is fixed. Device failures are the only automatic recovery path.

The full hardware soak, microphone calibration, storage fault, and event-day procedure is in [docs/event-day-reliability.md](docs/event-day-reliability.md).

## Known prototype limitations

- Hardware-specific camera, USB, acoustic, thermal, and long-session behavior must still pass the documented soak on the intended event laptop.
- Recordings remain WebM. There is no MP4 conversion, playback, retake, delete, gallery, upload, or backup flow.
- Non-empty interrupted WebM files may be flagged by the recording verifier because preservation takes priority over pretending the file is complete.
