import type { ReactElement, ReactNode } from 'react';
import { CameraPreview } from './CameraPreview';
import { GuestMachineShell } from './GuestMachineShell';
import { MicrophoneMeter } from './MicrophoneMeter';

interface CameraSessionLayoutProps {
  videoStream: MediaStream | null;
  audioLevel: number;
  controls: ReactNode;
  isRecording?: boolean;
}

export function CameraSessionLayout({
  videoStream,
  audioLevel,
  controls,
  isRecording = false
}: CameraSessionLayoutProps): ReactElement {
  return (
    <GuestMachineShell className="camera-session-screen">
      <div className="camera-session-layout">
        <div className="camera-stage">
          <CameraPreview stream={videoStream} className="camera-stage-video" />
          <div className="camera-safe-frame" aria-hidden="true" />

          {isRecording ? (
            <div className="recording-badge" aria-label="Recording">
              <span className="record-dot" aria-hidden="true" />
              REC
            </div>
          ) : null}

          {isRecording ? <MicrophoneMeter level={audioLevel} compact /> : null}
        </div>

        {controls}
      </div>
    </GuestMachineShell>
  );
}
