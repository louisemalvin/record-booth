import type { ReactElement } from 'react';

interface MicrophoneMeterProps {
  level: number;
  showLabel?: boolean;
  compact?: boolean;
}

const COMPACT_BAR_THRESHOLDS = [8, 22, 38, 56, 76];

export function MicrophoneMeter({
  level,
  showLabel = false,
  compact = false
}: MicrophoneMeterProps): ReactElement {
  const percentage = Math.round(Math.min(1, Math.max(0, level)) * 100);
  const hasUsefulLevel = percentage >= 12;

  if (compact) {
    return (
      <div
        className={`microphone-compact${hasUsefulLevel ? ' is-good' : ''}`}
        role="meter"
        aria-label={`Microphone level ${hasUsefulLevel ? 'good' : 'quiet'}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
      >
        <span>Mic</span>
        <span className="microphone-bars" aria-hidden="true">
          {COMPACT_BAR_THRESHOLDS.map((threshold) => (
            <i
              key={threshold}
              className={percentage >= threshold ? 'is-active' : ''}
            />
          ))}
        </span>
        <span>{hasUsefulLevel ? 'Good' : 'Quiet'}</span>
      </div>
    );
  }

  return (
    <div className="microphone-meter">
      {showLabel ? <div className="microphone-label">Microphone level</div> : null}
      <div
        className="microphone-track"
        role="meter"
        aria-label="Microphone level"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
      >
        <div
          className="microphone-level"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
