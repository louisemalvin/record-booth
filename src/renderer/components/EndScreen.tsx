import type { ReactElement } from 'react';
import { GuestMachineShell } from './GuestMachineShell';

interface EndScreenProps {
  remainingSeconds: number;
}

export function EndScreen({ remainingSeconds }: EndScreenProps): ReactElement {
  return (
    <GuestMachineShell className="end-screen">
      <div className="end-machine-layout">
        <section className="end-message" aria-labelledby="end-title">
          <div className="guest-heart-rule" aria-hidden="true">
            <span />
            <i>♥</i>
            <span />
          </div>
          <p className="end-kicker">Message saved</p>
          <h1 id="end-title">
            Thank
            <span>You.</span>
          </h1>
        </section>

        <div className="end-divider" aria-hidden="true" />

        <section className="end-status" aria-label="Booth reset">
          <div className="saved-mark" aria-hidden="true">✓</div>
          <span className="end-next-label">Next guest</span>
          <strong aria-live="polite">00:{String(remainingSeconds).padStart(2, '0')}</strong>
        </section>
      </div>
    </GuestMachineShell>
  );
}
