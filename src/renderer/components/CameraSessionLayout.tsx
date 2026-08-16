import type { ReactElement, ReactNode } from 'react';
import { CameraPreview } from './CameraPreview';
import { GuestMachineShell } from './GuestMachineShell';

interface CameraSessionLayoutProps {
  videoStream: MediaStream | null;
  controls: ReactNode;
  isRecoveringCamera?: boolean;
  isWrapping?: boolean;
  recoveryHeading?: string | null;
  recoveryInstruction?: string | null;
  onVideoChecking?: () => void;
  onVideoHealthy?: () => void;
  onVideoStalled?: () => void;
}

export function CameraSessionLayout({
  videoStream,
  controls,
  isRecoveringCamera = false,
  isWrapping = false,
  recoveryHeading = null,
  recoveryInstruction = null,
  onVideoChecking,
  onVideoHealthy,
  onVideoStalled
}: CameraSessionLayoutProps): ReactElement {
  return (
    <GuestMachineShell
      className={`camera-session-screen${isWrapping ? ' camera-session-screen--wrapping' : ''}`}
      rail={controls}
    >
      <div className="camera-session-layout">
        <div className="camera-stage">
          <CameraPreview
            stream={videoStream}
            className="camera-stage-video"
            onChecking={onVideoChecking}
            onHealthy={onVideoHealthy}
            onStalled={onVideoStalled}
          />
          {!videoStream && !isRecoveringCamera ? (
            <div className="camera-unavailable" role="status">
              <strong>Camera off</strong>
              <span>Connect a camera to enable recording.</span>
            </div>
          ) : null}
          {isRecoveringCamera && !recoveryHeading ? (
            <div className="camera-recovery-status" role="status">
              <span aria-hidden="true" />
              Reopening camera
            </div>
          ) : null}
          {recoveryHeading ? (
            <div className="device-recovery-message" role="status" aria-live="assertive">
              <strong>{recoveryHeading}</strong>
              {recoveryInstruction ? <span>{recoveryInstruction}</span> : null}
            </div>
          ) : null}
          {isWrapping ? (
            <div className="recording-wrap" role="status" aria-live="assertive">
              <strong>That’s a wrap!</strong>
            </div>
          ) : null}
        </div>
      </div>
    </GuestMachineShell>
  );
}
