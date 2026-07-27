import type { ReactElement, ReactNode } from 'react';
import { CameraPreview } from './CameraPreview';
import { MicrophoneMeter } from './MicrophoneMeter';
import { GrainOverlay } from './ui/GrainOverlay';

interface CameraSessionLayoutProps {
  videoStream: MediaStream | null;
  audioLevel: number;
  controls: ReactNode;
  isRecording?: boolean;
  remainingTime?: string;
}

export function CameraSessionLayout({
  videoStream,
  audioLevel,
  controls,
  isRecording = false,
  remainingTime
}: CameraSessionLayoutProps): ReactElement {
  return (
    <main className="booth-screen camera-session-screen">
      <GrainOverlay />
      <div className="camera-session-layout">
        <div className="camera-stage">
          <CameraPreview stream={videoStream} className="camera-stage-video" />
          <div className="camera-safe-frame" aria-hidden="true" />

          {isRecording ? (
            <>
              <div className="recording-badge" aria-label="Recording">
                <span className="record-dot" aria-hidden="true" />
                REC
              </div>
              <div className="recording-timer" aria-live="polite">
                {remainingTime}
              </div>
            </>
          ) : null}

          <MicrophoneMeter level={audioLevel} compact />
        </div>

        {controls}
      </div>
    </main>
  );
}
