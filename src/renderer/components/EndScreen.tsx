import type { ReactElement } from 'react';
import { GuestMachineShell } from './GuestMachineShell';

interface EndScreenProps {
  remainingSeconds: number;
  interrupted?: boolean;
}

export function EndScreen({
  remainingSeconds,
  interrupted = false
}: EndScreenProps): ReactElement {
  return (
    <GuestMachineShell className="end-screen">
      <div className="end-machine-layout">
        <section className="end-message" aria-labelledby="end-title">
          <div className="guest-heart-rule" aria-hidden="true">
            <span />
            <i>♥</i>
            <span />
          </div>
          <p className="end-kicker">
            {interrupted ? 'Partial message saved safely' : 'Message saved'}
          </p>
          <h1 id="end-title">
            Thank
            <span>You.</span>
          </h1>
        </section>

        <div className="end-divider" aria-hidden="true" />

        <section className="end-status" aria-label="Booth reset">
          <div className="saved-mark" aria-hidden="true">✓</div>
          <span className="end-next-label">
            {interrupted ? 'Equipment restarted - please try again' : 'Next guest'}
          </span>
          <strong aria-live="polite">00:{String(remainingSeconds).padStart(2, '0')}</strong>
        </section>
      </div>
    </GuestMachineShell>
  );
}
