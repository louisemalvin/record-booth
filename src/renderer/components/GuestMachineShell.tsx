import type { ReactElement, ReactNode } from 'react';
import { GrainOverlay } from './ui/GrainOverlay';

interface GuestMachineShellProps {
  children: ReactNode;
  rail: ReactNode;
  className?: string;
}

export function GuestMachineShell({
  children,
  rail,
  className = ''
}: GuestMachineShellProps): ReactElement {
  const classes = ['booth-screen', 'guest-machine-screen', className]
    .filter(Boolean)
    .join(' ');

  return (
    <main className={classes}>
      <div className="guest-machine-card">
        <section className="guest-machine-crt-bezel" aria-label="Booth screen">
          <div className="guest-machine-crt">
            <div className="guest-machine-crt-content">{children}</div>
            <span className="guest-machine-crt-switch-line" aria-hidden="true" />
          </div>
        </section>
        <aside className="guest-control-rail" aria-label="Booth controls">
          {rail}
          <GrainOverlay />
        </aside>
      </div>
    </main>
  );
}
