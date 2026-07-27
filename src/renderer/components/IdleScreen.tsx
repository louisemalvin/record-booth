import { useEffect, useRef, useState, type ReactElement } from 'react';
import { GrainOverlay } from './ui/GrainOverlay';
import { BoothReadout } from './ui/BoothReadout';

interface IdleScreenProps {
  onStart: () => void;
  maximumDurationSeconds: number;
}

const TOKEN_DROP_DURATION_MS = 520;

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function IdleScreen({
  onStart,
  maximumDurationSeconds
}: IdleScreenProps): ReactElement {
  const [isInserting, setIsInserting] = useState(false);
  const transitionTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (transitionTimeoutRef.current !== null) {
        window.clearTimeout(transitionTimeoutRef.current);
      }
    };
  }, []);

  const handleInsertToken = (): void => {
    if (isInserting) {
      return;
    }

    setIsInserting(true);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    transitionTimeoutRef.current = window.setTimeout(
      onStart,
      reduceMotion ? 0 : TOKEN_DROP_DURATION_MS
    );
  };

  return (
    <main className="booth-screen idle-screen">
      <GrainOverlay />

      <section className="idle-marquee" aria-labelledby="idle-title">
        <p className="idle-kicker">Leave a message for the couple</p>
        <h1 id="idle-title">
          Video
          <span>Booth</span>
        </h1>
        <div className="idle-lights" aria-hidden="true">
          <i /><i /><i /><i /><i />
        </div>
      </section>

      <section className="idle-console" aria-label="Start video booth">
        <div className="idle-readouts">
          <BoothReadout label="Mode" value="Video" />
          <BoothReadout
            label="Time limit"
            value={formatDuration(maximumDurationSeconds)}
          />
        </div>

        <div className={`token-control${isInserting ? ' is-inserting' : ''}`}>
          <button
            type="button"
            className="booth-token"
            aria-label="Insert L and A token to start"
            disabled={isInserting}
            onClick={handleInsertToken}
          >
            <span className="token-ornament" aria-hidden="true">
              <span>◆</span>
              <span>◆</span>
            </span>
            <span className="token-monogram">L&amp;A</span>
            <span className="token-year">2026</span>
          </button>

          <div className="token-slot">
            <div className="token-slot-plate" aria-hidden="true" />
            <span>Insert token to start</span>
          </div>
        </div>
      </section>
    </main>
  );
}
