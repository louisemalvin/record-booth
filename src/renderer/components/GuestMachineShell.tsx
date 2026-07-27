import type { ReactElement, ReactNode } from 'react';
import { SimpleFrame } from './idle/SimpleFrame';
import { GrainOverlay } from './ui/GrainOverlay';

interface GuestMachineShellProps {
  children: ReactNode;
  className?: string;
}

export function GuestMachineShell({
  children,
  className = ''
}: GuestMachineShellProps): ReactElement {
  const classes = ['booth-screen', 'guest-machine-screen', className]
    .filter(Boolean)
    .join(' ');

  return (
    <main className={classes}>
      <div className="guest-machine-card">
        <GrainOverlay />
        <SimpleFrame />
        {children}
      </div>
    </main>
  );
}
