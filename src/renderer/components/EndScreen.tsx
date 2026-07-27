import type { ReactElement } from 'react';
import { BoothReadout } from './ui/BoothReadout';
import { GrainOverlay } from './ui/GrainOverlay';

interface EndScreenProps {
  remainingSeconds: number;
}

export function EndScreen({ remainingSeconds }: EndScreenProps): ReactElement {
  return (
    <main className="booth-screen end-screen">
      <GrainOverlay />

      <section className="end-message">
        <p className="end-kicker">Message saved</p>
        <h1>Thank you.</h1>
      </section>

      <section className="end-status" aria-label="Booth status">
        <div className="end-status-readout">
          <BoothReadout label="Status" value="Saved" />
        </div>
        <div className="end-countdown">
          <span>Next guest</span>
          <strong aria-live="polite">00:{String(remainingSeconds).padStart(2, '0')}</strong>
        </div>
      </section>
    </main>
  );
}
