import { useEffect, useState } from 'react';

export function useCountdown(durationSeconds: number, onComplete: () => void): number {
  const [remainingSeconds, setRemainingSeconds] = useState(durationSeconds);

  useEffect(() => {
    if (durationSeconds <= 0) {
      setRemainingSeconds(0);
      return undefined;
    }

    const startedAt = Date.now();
    setRemainingSeconds(durationSeconds);

    const timer = window.setInterval(() => {
      const elapsedSeconds = Math.floor((Date.now() - startedAt) / 1_000);
      const nextRemaining = Math.max(0, durationSeconds - elapsedSeconds);
      setRemainingSeconds(nextRemaining);

      if (nextRemaining === 0) {
        window.clearInterval(timer);
        onComplete();
      }
    }, 100);

    return () => {
      window.clearInterval(timer);
    };
  }, [durationSeconds, onComplete]);

  if (durationSeconds > 0 && remainingSeconds === 0) {
    return durationSeconds;
  }

  return remainingSeconds;
}
