import type { ReactElement } from 'react';
import { GuestMachineShell } from './GuestMachineShell';
import { TokenStartControl } from './idle/TokenStartControl';

interface IdleScreenProps {
  onStart: () => void;
}

export function IdleScreen({ onStart }: IdleScreenProps): ReactElement {
  return (
    <GuestMachineShell
      className="idle-screen"
      rail={
        <section className="idle-control-rail" aria-label="Start video booth">
          <TokenStartControl onStart={onStart} />
        </section>
      }
    >
      <section className="idle-crt-content" aria-labelledby="idle-title">
        <div className="idle-message-stack">
          <p className="idle-date">29 · 08 · 26</p>
          <p className="idle-lead">Leave a message for</p>
          <h1 id="idle-title" className="idle-names">
            Louise <i>&amp;</i> Angel
          </h1>
          <span className="idle-rule" aria-hidden="true" />
        </div>
        <p className="idle-start-prompt">Insert coin to start</p>
      </section>
    </GuestMachineShell>
  );
}
