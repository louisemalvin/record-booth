import type { ReactElement } from 'react';
import { GrainOverlay } from './ui/GrainOverlay';

export function ErrorScreen(): ReactElement {
  return (
    <main className="booth-screen error-screen">
      <GrainOverlay />
      <section>
        <p className="error-kicker">Out of service</p>
        <h1>Please ask the organiser for help.</h1>
      </section>
    </main>
  );
}
