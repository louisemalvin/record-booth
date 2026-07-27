import type { ReactElement } from 'react';
import { RecordingPrompts } from './RecordingPrompts';
import { BoothButton } from './ui/BoothButton';

interface RecordingScreenProps {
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
  prompts,
  remainingSeconds,
  onStop
}: RecordingScreenProps): ReactElement {
  const formattedTime = formatRemainingTime(remainingSeconds);

  return (
    <aside className="camera-control-rail recording-control-rail">
      <div className="guest-heart-rule" aria-hidden="true">
        <span />
        <i>♥</i>
        <span />
      </div>
      <strong className="rail-timer" aria-live="polite">
        {formattedTime}
      </strong>
      {prompts.length > 0 ? <RecordingPrompts prompts={prompts} /> : null}
      <BoothButton className="finish-button" onClick={onStop}>
        <span className="stop-icon" aria-hidden="true" />
        Finish
      </BoothButton>
    </aside>
  );
}
