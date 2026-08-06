import { useEffect, useState, type ReactElement } from 'react';
import type { AudioLevelReading, AudioSignalStatus } from '../audio-level';

interface MicrophoneMeterProps {
  reading: AudioLevelReading;
  showLabel?: boolean;
  compact?: boolean;
  distanceCheck?: boolean;
}

const BAR_THRESHOLDS = [3, 6, 10, 15, 22, 32, 46, 64];
type SpeakingDistance = 'idle' | 'far' | 'good' | 'close';

function getSpeakingDistance(status: AudioSignalStatus): SpeakingDistance {
  switch (status) {
    case 'silent':
      return 'idle';
    case 'quiet':
      return 'far';
    case 'good':
      return 'good';
    case 'hot':
    case 'clipping':
      return 'close';
  }
}

const DISTANCE_LABELS: Record<SpeakingDistance, string> = {
  idle: 'Say something',
  far: 'Move a little closer',
  good: 'Perfect distance',
  close: 'A little too close'
};

const SIGNAL_LABELS: Record<AudioSignalStatus, string> = {
  silent: 'Waiting for speech',
  quiet: 'Voice is too quiet',
  good: 'Voice level is good',
  hot: 'Voice level is high',
  clipping: 'Signal is clipping'
};

export function MicrophoneMeter({
  reading,
  showLabel = false,
  compact = false,
  distanceCheck = false
}: MicrophoneMeterProps): ReactElement {
  const percentage = Math.round(reading.level * 100);
  const peakPercentage = Math.round(reading.peakLevel * 100);
  const candidateDistance = getSpeakingDistance(reading.status);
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
      {showLabel ? (
        <div className="microphone-label">
          <span>Processed voice level</span>
          <strong className={`microphone-signal microphone-signal--${reading.status}`}>
            {SIGNAL_LABELS[reading.status]}
          </strong>
        </div>
      ) : null}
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
        <span
          className="microphone-peak"
          style={{ left: `${peakPercentage}%` }}
          aria-hidden="true"
        />
      </div>
      {showLabel ? (
        <div className="microphone-readout" aria-live="polite">
          <span>Speak normally into the microphone.</span>
          <strong>
            {Number.isFinite(reading.rmsDbfs)
              ? `${Math.round(reading.rmsDbfs)} dBFS`
              : '-∞ dBFS'}
          </strong>
        </div>
      ) : null}
    </div>
  );
}
