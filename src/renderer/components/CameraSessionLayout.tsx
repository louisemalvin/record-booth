import type { ReactElement, ReactNode } from 'react';
import type { DeviceRecoveryState } from '../state/app-reducer';
import { deviceRecoveryPresentation } from '../state/app-reducer';
import { CameraPreview } from './CameraPreview';
import { GuestMachineShell } from './GuestMachineShell';
import { RecordingStartCountdown } from './RecordingStartCountdown';

interface CameraSessionLayoutProps {
  videoStream: MediaStream | null;
  controls: ReactNode;
  recovery?: DeviceRecoveryState | null;
  isWrapping?: boolean;
  isStartingRecording?: boolean;
  onRecordingCountdownComplete?: () => void | Promise<void>;
  onVideoChecking?: () => void;
  onVideoHealthy?: () => void;
  onVideoStalled?: () => void;
}

export function CameraSessionLayout({
  videoStream,
  controls,
  recovery = null,
  isWrapping = false,
  isStartingRecording = false,
  onRecordingCountdownComplete,
  onVideoChecking,
  onVideoHealthy,
  onVideoStalled
}: CameraSessionLayoutProps): ReactElement {
  const recoveryPresentation = recovery ? deviceRecoveryPresentation(recovery) : null;
  const isRecoveringCamera = recovery?.device === 'video';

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
          {isRecoveringCamera && !recoveryPresentation ? (
            <div className="camera-recovery-status" role="status">
              <span aria-hidden="true" />
              Reopening camera
            </div>
          ) : null}
          {recoveryPresentation ? (
            <div className="device-recovery-message" role="status" aria-live="assertive">
              <strong>{recoveryPresentation.heading}</strong>
              <span>{recoveryPresentation.instruction}</span>
            </div>
          ) : null}
          {isWrapping ? (
            <div className="recording-wrap" role="status" aria-live="assertive">
              <strong>That’s a wrap!</strong>
            </div>
          ) : null}
          {isStartingRecording && onRecordingCountdownComplete ? (
            <RecordingStartCountdown onComplete={onRecordingCountdownComplete} />
          ) : null}
        </div>
      </div>
    </GuestMachineShell>
  );
}
