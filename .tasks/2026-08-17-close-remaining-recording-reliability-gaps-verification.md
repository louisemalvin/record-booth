# Recording reliability verification evidence

Date: 2026-08-17 (Australia/Hobart)

Status: implementation and automated coverage are complete, but the packaged
Linux/hardware acceptance matrix is not complete. The available physical
camera produced corrupted V4L2 buffers and did not deliver a usable decoded
frame stream, so no recording could be safely created.

## Automated verification

Commands were run from the repository at final HEAD `4904e40`.

| Time (+10:00) | Command | Result |
| --- | --- | --- |
| 00:39:17 | `npm run lint` | PASS, exit 0 |
| 00:39:19 | `npm run typecheck` | PASS, exit 0 |
| 00:39:20 | `npm test` | PASS, 19 test files and 72 tests |
| 00:39:21 | `npm run package` | PASS; produced `out/Wedding Message Booth-linux-x64` and `resources/app.asar` |
| 00:39:23 | `npm run make` | BLOCKED, exit 1: Forge Linux ZIP maker returned `spawn zip ENOENT`; `zip` is not installed on the host |
| 00:39:24 | `npm run verify:recordings` | Exit 2 with the required usage message because the script requires a recordings path |
| 00:39:25 | `npm audit --omit=dev` | PASS, exit 0: 0 production vulnerabilities |
| 00:39:27 | `git diff --check` | PASS, exit 0 |
| 00:39:39 | `npm audit` | Exit 1 because of 26 existing development-chain advisories: 3 low, 22 high, 1 critical; no audit fix or dependency upgrade was run |
| 00:39:53 | `npm run verify:recordings -- /tmp/record-booth-hardware-fpvnzz/recordings` | Exit 1: no WebM recordings found |

The packaged application used for the hardware attempt was:

```text
out/Wedding Message Booth-linux-x64/Wedding Message Booth
```

## Packaged Linux hardware attempt

Host evidence:

- Kernel: `Linux lou-pc-cachy 7.1.8-1-cachyos #1 SMP PREEMPT_DYNAMIC Mon Aug 10 2026 x86_64`
- Session: Wayland with `DISPLAY=:0` and `WAYLAND_DISPLAY=wayland-0`
- Physical camera: `FHD Camera`, `/dev/video0`, `/dev/video1`, `/dev/media0`
- Physical microphones: Yamaha ZG02 and FHD Camera microphone were enumerated by PipeWire.
- The connected `Mobile Webcam` `/dev/video10` was a v4l2loopback video-output device, not a usable capture fallback.

The packaged app was launched with an isolated user-data directory and the
disposable output path `/tmp/record-booth-hardware-fpvnzz/recordings`. The
selected exact devices were:

| Device | Label | Chromium device ID |
| --- | --- | --- |
| Camera | FHD Camera | `fe715b7147ac485c9fd8725f017aecbfc2cc2e2e315a8e09f2d07c9472aa4832` |
| Microphone | Yamaha ZG02 (Console) Analog Stereo | `dc0e94657c25fd7925044e5a824ca9ddb621945df377a11d02341a1306b6826a` |

The exact Yamaha microphone `getUserMedia` request returned a live track with
the exact requested device ID. The exact FHD Camera request returned a live
track with the exact requested device ID and 1280x720 at 30 fps. However, the
camera health path could not obtain a reliable decoded frame: the video
element reported readyState 4 and an advancing currentTime, but
`requestVideoFrameCallback` observed only one callback over approximately
6.2 seconds. The packaged Electron log reported twice:

```text
v4l2_capture_delegate.cc:1133 Dequeued v4l2 buffer contains corrupted data (1022 bytes).
```

The guest UI consequently showed `Camera feed stopped. Reconnect the selected
camera.` and `REOPENING CAMERA`; Start Booth remained disabled. No complete or
incomplete WebM was created.

The reserved-microphone behavior did pass in the packaged app. Saving
`audioDeviceId: "default"` and reloading normalized it to an empty selection;
the disabled `Select a microphone` placeholder remained selected, no
`Default`/`Communications` option was selectable, and Start Booth remained
disabled. Named physical options remained available.

The missing-output-path check also passed. After explicitly removing the
disposable recordings directory, validation did not recreate it. The guest
UI showed `Output folder unavailable: ENOENT: no such file or directory, stat
'/tmp/record-booth-hardware-fpvnzz/recordings'`, and Start Booth remained
disabled. The disposable directory was explicitly recreated afterward.

## Hardware matrix

| # | Scenario | Result and evidence |
| ---: | --- | --- |
| 1 | Named physical microphone and reserved aliases | PASS. Exact Yamaha selected; `default` persisted as unconfigured; reserved aliases were not selectable. |
| 2 | Ten-second automatic recording | BLOCKED by camera decoded-frame/V4L2 corruption; no file to inspect. |
| 3 | Finish-button recording | BLOCKED by the same camera failure; no file to inspect. |
| 4 | Selected-camera Ready/Recording interruption and recovery | NOT RUN; a recording could not be started safely, so no partial or recovery cycle was available. |
| 5 | Selected-microphone Ready/Recording interruption and recovery | NOT RUN; a recording could not be started safely, so the complete raw/processed/context recovery gate could not be exercised on hardware. |
| 6 | Interruption with finalization failure | NOT RUN; no controlled recording interruption was available. |
| 7 | Missing disposable output path | PASS. The missing path was not recreated and the app displayed `Output folder unavailable`; Start was disabled. |
| 8 | Full, denied/read-only, and I/O output cases | NOT RUN; no safe hardware/output injection was performed after the camera blocker. |
| 9 | Force-close after non-empty chunks and relaunch recovery | NOT RUN; no non-empty partial was produced. |
| 10 | Verify newly created recordings and manual A/V inspection | BLOCKED. The path-specific verifier reported `No WebM recordings found`. |
| 11 | Ten-minute preview and several recordings | BLOCKED; no recording could be started. |

There are therefore no new filenames, durations, codecs, or synchronized A/V
files to report. The available camera/driver must be repaired or replaced,
then matrix items 2–6 and 8–11 must be rerun on the intended wedding-day
hardware before this contract can be claimed complete.

The isolated packaged-app process was stopped after testing. The disposable
output directory was restored, and the isolated settings were restored to a
120-second maximum duration with the named physical camera and Yamaha
microphone selected. No production recording directory or user settings were
modified.
