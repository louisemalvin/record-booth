import type { ReactElement } from 'react';
import { CameraSessionLayout } from './CameraSessionLayout';
import { BoothButton } from './ui/BoothButton';

interface RecordingScreenProps {
  videoStream: MediaStream | null;
  audioLevel: number;
  remainingSeconds: number;
  onStop: () => void;
}

function formatRemainingTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function RecordingScreen({
  videoStream,
  audioLevel,
  remainingSeconds,
  onStop
}: RecordingScreenProps): ReactElement {
  const formattedTime = formatRemainingTime(remainingSeconds);

  return (
    <CameraSessionLayout
      videoStream={videoStream}
      audioLevel={audioLevel}
      isRecording
      remainingTime={formattedTime}
      controls={(
        <div className="camera-control-bar">
          <div className="recording-summary">
            <span className="record-dot" aria-hidden="true" />
            <strong>Recording</strong>
            <span aria-live="polite">{formattedTime} remaining</span>
          </div>
          <BoothButton className="finish-button" onClick={onStop}>
            <span className="stop-icon" aria-hidden="true" />
            Finish
          </BoothButton>
        </div>
      )}
    />
  );
}
