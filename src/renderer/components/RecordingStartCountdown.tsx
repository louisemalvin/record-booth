import { useEffect, useRef, useState, type ReactElement } from 'react';
import {
  RECORDING_START_COUNTDOWN_GO_HOLD_MS,
  RECORDING_START_COUNTDOWN_STEP_MS,
  RECORDING_START_COUNTDOWN_STEPS
} from '../recording-start-countdown';

interface RecordingStartCountdownProps {
  onComplete: () => void | Promise<void>;
}

export function RecordingStartCountdown({
  onComplete
}: RecordingStartCountdownProps): ReactElement {
  const [stepIndex, setStepIndex] = useState(0);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const isFinalStep = stepIndex === RECORDING_START_COUNTDOWN_STEPS.length - 1;
    const timer = window.setTimeout(() => {
      if (isFinalStep) {
        void onCompleteRef.current();
        return;
      }

      setStepIndex((current) => current + 1);
    }, isFinalStep ? RECORDING_START_COUNTDOWN_GO_HOLD_MS : RECORDING_START_COUNTDOWN_STEP_MS);

    return () => window.clearTimeout(timer);
  }, [stepIndex]);

  const label = RECORDING_START_COUNTDOWN_STEPS[stepIndex];

  return (
    <div
      className="recording-wrap recording-start-countdown"
      role="status"
      aria-live="assertive"
      aria-label={`Recording starts with ${label}`}
    >
      <strong key={stepIndex}>{label}</strong>
    </div>
  );
}
