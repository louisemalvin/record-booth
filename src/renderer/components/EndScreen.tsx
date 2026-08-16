import type { ReactElement } from 'react';
import { GuestMachineShell } from './GuestMachineShell';

interface EndScreenProps {
  remainingSeconds: number;
  interrupted?: boolean;
  onReset?: () => void;
}

export function EndScreen({
  remainingSeconds,
  interrupted = false,
  onReset
}: EndScreenProps): ReactElement {
  return (
    <GuestMachineShell
      className={`end-screen${interrupted ? ' end-screen--interrupted' : ''}`}
      rail={
        <section
          className="end-controls end-controls--ready"
          aria-label="Booth reset"
        >
          <p className="reset-label">Resetting in</p>
          <strong className="reset-count" aria-live="polite">
            {String(remainingSeconds).padStart(2, '0')}
          </strong>
          {onReset ? (
            <button type="button" className="reset-now" onClick={onReset}>
              Reset now
            </button>
          ) : null}
        </section>
      }
    >
      <section className="end-crt-content" aria-labelledby="end-title">
        <div className="end-letter end-letter--approved">
          <h1 id="end-title" className="letter-thank">Thank you</h1>
          <p className="letter-lines">
            <span>for the message,</span>
            <span>for being here,</span>
            <span>for celebrating with us.</span>
          </p>
          <p className="end-signoff">
            With love,
            <span>Louise &amp; Angel</span>
          </p>
        </div>
        {interrupted ? (
          <span className="visually-hidden" role="status">
            The partial message was saved safely. Please try again.
          </span>
        ) : null}
      </section>
    </GuestMachineShell>
  );
}
