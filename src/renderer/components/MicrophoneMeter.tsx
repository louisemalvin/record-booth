import type { ReactElement } from 'react';
import type { AudioLevelReading, AudioSignalStatus } from '../audio-level';

interface MicrophoneMeterProps {
  reading: AudioLevelReading;
  showLabel?: boolean;
  distanceCheck?: boolean;
}

const BAR_THRESHOLDS = [3, 6, 10, 15, 22, 32, 46, 64];
const SEGMENT_THRESHOLDS = [5, 15, 25, 35, 45, 55, 65, 75, 85, 95];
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

const SIGNAL_LABELS: Record<AudioSignalStatus, string> = {
  silent: 'Waiting for speech',
  quiet: 'Voice is too quiet',
  good: 'Voice level is good',
  hot: 'Voice level is high',
  clipping: 'Signal is clipping'
};

function formatDbfs(value: number): string {
  return Number.isFinite(value) ? `${Math.round(value)} dBFS` : '-∞ dBFS';
}

export function MicrophoneMeter({
  reading,
  showLabel = false,
  distanceCheck = false
}: MicrophoneMeterProps): ReactElement {
  const percentage = Math.round(reading.level * 100);
  const technicalReadout = `${formatDbfs(reading.rmsDbfs)} · peak ${formatDbfs(reading.peakDbfs)}`;
  const speakingDistance = getSpeakingDistance(reading.status);

  if (distanceCheck) {
    return (
      <div
        className={`speaking-distance speaking-distance--${speakingDistance}`}
        role="meter"
        aria-label={`Microphone level: ${SIGNAL_LABELS[reading.status]}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
      >
        <span className="guest-microphone-label" aria-hidden="true">Mic</span>
        <span className="microphone-bars microphone-bars--distance" aria-hidden="true">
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
    <div
      className={`setup-meter setup-meter--${reading.status}`}
      role="meter"
      aria-label={`Microphone level: ${reading.status}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percentage}
    >
      {showLabel ? (
        <div className="setup-meter-header">
          <span>Processed voice level</span>
          <strong>{SIGNAL_LABELS[reading.status]}</strong>
        </div>
      ) : null}
      <span className="setup-meter-segments" aria-hidden="true">
        {SEGMENT_THRESHOLDS.map((threshold) => (
          <i
            key={threshold}
            className={percentage >= threshold ? 'is-active' : ''}
          />
        ))}
      </span>
      {showLabel ? (
        <div className="setup-meter-readout" aria-live="polite">
          <span>Speak normally into the microphone.</span>
          <strong>{technicalReadout}</strong>
        </div>
      ) : null}
    </div>
  );
}
