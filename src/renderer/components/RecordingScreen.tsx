import type { ReactElement } from 'react';
import type { AudioLevelReading } from '../audio-level';
import { MicrophoneMeter } from './MicrophoneMeter';
import { RecordingPrompts } from './RecordingPrompts';

interface RecordingScreenProps {
  audioReading: AudioLevelReading;
  prompts: readonly string[];
  remainingSeconds: number;
  onStop: () => void;
}

function formatRemainingTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function RecordingScreen({
  audioReading,
  prompts,
  remainingSeconds,
  onStop
}: RecordingScreenProps): ReactElement {
  const formattedTime = formatRemainingTime(remainingSeconds);

  return (
    <div className="session-overlay recording-overlay">
      <div className="recording-badge" aria-label="Recording">
        <span className="record-dot" aria-hidden="true" />
        REC
      </div>
      <strong className="overlay-chip session-timer-chip" aria-live="polite">
        {formattedTime}
      </strong>
      {prompts.length > 0 ? <RecordingPrompts prompts={prompts} /> : null}
      <MicrophoneMeter reading={audioReading} compact />
      <div className="shutter-control">
        <button
          type="button"
          className="shutter-button shutter-button--finish"
          onClick={onStop}
          aria-label="Finish recording"
        >
          <span className="stop-icon" aria-hidden="true" />
          <span>Finish recording</span>
        </button>
      </div>
    </div>
  );
}
