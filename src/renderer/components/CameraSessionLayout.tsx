import type { ReactElement, ReactNode } from 'react';
import { CameraPreview } from './CameraPreview';
import { GuestMachineShell } from './GuestMachineShell';

interface CameraSessionLayoutProps {
  videoStream: MediaStream | null;
  controls: ReactNode;
  isRecoveringCamera?: boolean;
  onVideoChecking?: () => void;
  onVideoHealthy?: () => void;
  onVideoStalled?: () => void;
}

export function CameraSessionLayout({
  videoStream,
  controls,
  isRecoveringCamera = false,
  onVideoChecking,
  onVideoHealthy,
  onVideoStalled
}: CameraSessionLayoutProps): ReactElement {
  return (
    <GuestMachineShell className="camera-session-screen">
      <div className="camera-session-layout">
        <div className="camera-stage">
          <CameraPreview
            stream={videoStream}
            className="camera-stage-video"
            onChecking={onVideoChecking}
            onHealthy={onVideoHealthy}
            onStalled={onVideoStalled}
          />
          {isRecoveringCamera ? (
            <div className="camera-recovery-status" role="status">
              <span aria-hidden="true" />
              Reopening camera
            </div>
          ) : null}
          {controls}
        </div>
      </div>
    </GuestMachineShell>
  );
}
