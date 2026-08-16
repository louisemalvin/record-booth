import type { ReactElement } from 'react';
import type { AudioLevelReading } from '../audio-level';
import { MicrophoneMeter } from './MicrophoneMeter';
import { RecordingPrompts } from './RecordingPrompts';

interface SessionRailControlsProps {
  mode: 'ready' | 'recording';
  audioReading: AudioLevelReading;
  timeSeconds: number;
  actionLabel: string;
  onAction: () => void;
  canActivate?: boolean;
}

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function SessionRailControls({
  mode,
  audioReading,
  timeSeconds,
  actionLabel,
  onAction,
  canActivate = true
}: SessionRailControlsProps): ReactElement {
  const isRecording = mode === 'recording';
  const formattedTime = formatTime(timeSeconds);

  return (
    <div
      className={`session-rail-controls ${mode}-controls session-rail-controls--with-ideas`}
    >
      <div className="rail-status">
        <p className={`rail-kicker${isRecording ? ' rail-kicker--recording' : ''}`}>
          <span className="status-dot" aria-hidden="true" />
          {isRecording ? 'Rec' : 'Ready'}
        </p>
        <strong
          className="rail-timer"
          aria-label={`${isRecording ? 'Recording time remaining' : 'Recording time available'}: ${formattedTime}`}
          aria-live={isRecording ? 'polite' : undefined}
        >
          {formattedTime}
        </strong>
      </div>
      <span className="rail-divider" aria-hidden="true" />
      <MicrophoneMeter reading={audioReading} distanceCheck />
      <button
        type="button"
        className={`record-action${isRecording ? ' record-action--finish' : ''}`}
        onClick={onAction}
        disabled={!canActivate}
        aria-label={actionLabel}
      >
        <span className="record-action-face">
          <span className="record-icon" aria-hidden="true" />
        </span>
        <span className="record-action-label" aria-hidden="true">
          <strong>{isRecording ? 'Finish' : 'Start'}</strong>
          <small>Recording</small>
        </span>
      </button>
      <RecordingPrompts />
    </div>
  );
}
