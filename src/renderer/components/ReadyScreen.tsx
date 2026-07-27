import type { ReactElement } from 'react';
import { CameraSessionLayout } from './CameraSessionLayout';
import { BoothButton } from './ui/BoothButton';

interface ReadyScreenProps {
  videoStream: MediaStream | null;
  audioLevel: number;
  onStartRecording: () => void;
}

export function ReadyScreen({
  videoStream,
  audioLevel,
  onStartRecording
}: ReadyScreenProps): ReactElement {
  return (
    <CameraSessionLayout
      videoStream={videoStream}
      audioLevel={audioLevel}
      controls={(
        <div className="camera-control-bar">
          <h1 className="ready-heading">Ready?</h1>
          <BoothButton onClick={onStartRecording}>I&apos;m ready</BoothButton>
        </div>
      )}
    />
  );
}
