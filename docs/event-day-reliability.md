# Event-day reliability checklist

Use the exact laptop, power supply, camera, microphone, cables, USB ports, and output drive intended for the wedding. A clean software build cannot prove hardware, acoustics, storage, or USB stability.

## Three to seven days before

1. Build and check the release:

   ```bash
   npm ci
   npm run typecheck
   npm run lint
   npm test
   npm run package
   npm run make
   ```

2. Run the packaged app, not only `npm start`.
3. Disable automatic sleep, screen blanking, lock-screen prompts, notifications, and automatic updates for the event window.
4. Use mains power. Secure every cable so guests cannot pull the USB connectors.
5. Use the organiser-selected local output folder during the session. The default is `~/Videos/Wedding Message Booth`; copy it to a second drive after the event if desired.
6. Check free space. The configured 4 Mbps video plus audio is about 31 MB per recorded minute. Keep at least three times the estimated session requirement free.

## Camera soak

1. Open Setup and confirm the preview reports 1280 x 720 at about 30 fps.
2. Leave the preview visible for 30 minutes. Watch for growing delay, freezes, or a `Camera feed stopped` message.
3. Record at least 25 short messages in a row, including three at the maximum planned guest duration.
4. Confirm Ready and Recording keep the same crop and that every Finish action reaches Wrapping and Thank You while finalization continues in the background.
5. While Ready, unplug the selected camera once. Confirm `Camera disconnected`, reconnect that exact camera, wait for the two-second healthy hold, then confirm the booth returns to Idle. No other connected camera may be selected.
6. Repeat the soak in lighting close to the venue. Low light can reduce a webcam's real frame rate even when software is healthy.

## Dynamic microphone calibration

1. Place the microphone exactly where it will be at the event. Dynamic microphones need close, consistent speaking distance.
2. In Setup, start at the default `+6 dB` microphone gain.
3. Play crowd noise from behind or beside the microphone at a realistic volume. Speak normally from the guest position.
4. Adjust gain one step at a time until normal speech holds `Voice level is good`.
5. Loud words may briefly show `Voice level is high`. Reduce gain if `Signal is clipping` appears.
6. Make a 30-second test recording. Listen on headphones outside the noisy room and check:

   - Speech is comfortably louder than the background.
   - Quiet speakers remain understandable.
   - Loud speakers do not crackle or distort.
   - No speaker monitoring or feedback is audible.

7. Test at least one quiet and one loud speaker. Do not rely only on the live meter.
8. Keep browser automatic gain control off unless the event-hardware comparison proves it sounds better. The booth already applies high-pass filtering, controlled gain, and compression to the recorded track.

## Storage and file verification

1. Record five representative clips in the final output folder.
2. Confirm Thank You begins without waiting for the final rename, then confirm each normal file is present as a final `.webm` before Idle returns.
3. Install `ffprobe` from FFmpeg, then verify every WebM file. The verifier checks for audio, video, readable packets, and a minimum video-to-audio packet ratio that catches severe camera lag:

   ```bash
   npm run verify:recordings -- "/path/to/Wedding Message Booth"
   ```

4. Open the longest file in a normal media player and seek near its beginning, middle, and end.
5. Confirm filenames are unique and no `.part` files remain after a successful recording. Non-empty interrupted `.part` files must be preserved as `-incomplete.webm`.
6. Temporarily make a test output folder unavailable, record a short clip, and confirm `Output folder unavailable` or `Storage is full` appears instead of a false success. Fix the cause and relaunch into Setup.

## Event morning

1. Reboot the laptop.
2. Reconnect hardware to the same tested USB ports.
3. Confirm date, time, free storage, mains power, disabled sleep, and the selected output folder.
4. Record and play back one final clip with both video and audio.
5. Run the verifier against that clip.
6. Start the booth and leave Setup only after the processed voice meter is in range.

## During the session

- Keep the laptop ventilated. Thermal throttling can look like camera lag.
- Check the file count and free space during a natural break.
- If the booth says `Camera disconnected` or `Microphone disconnected`, reconnect the selected exact device and let the two-second health hold finish.
- If a recording is interrupted, its non-empty partial is preserved as `-incomplete.webm` before the booth returns to Idle.
- If the out-of-service screen appears, close and relaunch the app, inspect the brief reason in Setup, fix cables or storage, then make and verify a new test clip.
- Thank You may be visible while finalization completes; do not admit another guest until the countdown returns to Idle.

## After the session

1. Close the app after the booth is Idle.
2. Run the recording verifier across the whole output folder.
3. Copy the folder to a second physical drive before transporting or editing the files.
4. Spot-check the first, middle, and last clips with headphones.
