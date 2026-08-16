import type { ReactElement } from 'react';
import { GrainOverlay } from './ui/GrainOverlay';

interface ErrorScreenProps {
  heading?: string | null;
  instruction?: string | null;
  detail?: string | null;
}

export function ErrorScreen({
  heading = null,
  instruction = null,
  detail = null
}: ErrorScreenProps): ReactElement {
  return (
    <main className="booth-screen error-screen">
      <GrainOverlay />
      <section>
        <p className="error-kicker">Out of service</p>
        <h1>{heading ?? 'Please ask the organiser for help.'}</h1>
        {instruction ? <p>{instruction}</p> : null}
        {detail ? <p className="visually-hidden">{detail}</p> : null}
      </section>
    </main>
  );
}
