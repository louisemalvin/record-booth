import type { ReactElement } from 'react';
import { GuestMachineShell } from './GuestMachineShell';
import { TokenStartControl } from './idle/TokenStartControl';

interface IdleScreenProps {
  onStart: () => void;
}

export function IdleScreen({ onStart }: IdleScreenProps): ReactElement {
  return (
    <GuestMachineShell className="idle-screen">
      <div className="idle-layout">
        <section className="idle-introduction" aria-labelledby="idle-title">
          <div className="idle-introduction-inner">
            <div className="idle-heading-ornament" aria-hidden="true">
              <span />
              <i>♥</i>
              <span />
            </div>
            <p className="idle-kicker">Leave a message for the couple</p>
            <h1 id="idle-title">
              Video
              <span>Booth</span>
            </h1>
            <div className="idle-copy-rule" aria-hidden="true" />
            <p className="idle-description">
              Share a memory, some advice,
              <br />
              a joke, or simply say hello.
            </p>
          </div>
        </section>

        <div className="idle-divider" aria-hidden="true">
          <span />
          <i>♥</i>
          <span />
        </div>

        <section className="idle-console" aria-label="Start video booth">
          <TokenStartControl onStart={onStart} />
        </section>
      </div>
    </GuestMachineShell>
  );
}
