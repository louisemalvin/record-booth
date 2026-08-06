import type { ReactElement } from 'react';
import { GuestMachineShell } from './GuestMachineShell';

export function SavingScreen(): ReactElement {
  return (
    <GuestMachineShell className="saving-screen">
      <section className="saving-message" aria-labelledby="saving-title">
        <span className="saving-spinner" aria-hidden="true" />
        <p>One moment</p>
        <h1 id="saving-title">Securing your message</h1>
        <span role="status">Keep the booth open while the recording is saved.</span>
      </section>
    </GuestMachineShell>
  );
}
