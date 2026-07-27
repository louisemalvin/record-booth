import { useEffect, useState, type ReactElement } from 'react';

interface MicrophoneMeterProps {
  level: number;
  showLabel?: boolean;
  compact?: boolean;
  distanceCheck?: boolean;
}

const BAR_THRESHOLDS = [3, 6, 10, 15, 22, 32, 46, 64];
type SpeakingDistance = 'idle' | 'far' | 'good' | 'close';

function getSpeakingDistance(percentage: number): SpeakingDistance {
  if (percentage < 3) {
    return 'idle';
  }

  if (percentage < 7) {
    return 'far';
  }

  if (percentage >= 64) {
    return 'close';
  }

  return 'good';
}

const DISTANCE_LABELS: Record<SpeakingDistance, string> = {
  idle: 'Say something',
  far: 'Move a little closer',
  good: 'Perfect distance',
  close: 'A little too close'
};

export function MicrophoneMeter({
  level,
  showLabel = false,
  compact = false,
  distanceCheck = false
}: MicrophoneMeterProps): ReactElement {
  const percentage = Math.round(Math.min(1, Math.max(0, level)) * 100);
  const candidateDistance = getSpeakingDistance(percentage);
  const [speakingDistance, setSpeakingDistance] =
    useState<SpeakingDistance>(candidateDistance);

  useEffect(() => {
    if (candidateDistance === speakingDistance) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setSpeakingDistance(candidateDistance);
    }, 550);

    return () => {
      window.clearTimeout(timer);
    };
  }, [candidateDistance, speakingDistance]);

  if (distanceCheck) {
    return (
      <div
        className={`speaking-distance speaking-distance--${speakingDistance}`}
        role="meter"
        aria-label={`Speaking distance: ${DISTANCE_LABELS[speakingDistance]}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
      >
        <span className="speaking-distance-prompt">Microphone check</span>
        <span className="microphone-bars microphone-bars--distance" aria-hidden="true">
          {BAR_THRESHOLDS.map((threshold) => (
            <i
              key={threshold}
              className={percentage >= threshold ? 'is-active' : ''}
            />
          ))}
        </span>
        <strong aria-live="polite">{DISTANCE_LABELS[speakingDistance]}</strong>
      </div>
    );
  }

  if (compact) {
    return (
      <div
        className="microphone-compact"
        role="meter"
        aria-label="Speaking level"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
      >
        <span className="microphone-bars" aria-hidden="true">
          {BAR_THRESHOLDS.map((threshold) => (
            <i
              key={threshold}
              className={percentage >= threshold ? 'is-active' : ''}
            />
          ))}
        </span>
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
