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
  const visibleHeading = heading ?? 'Recording failed';
  const visibleInstruction =
    instruction ?? 'Restart the booth before recording another message.';

  return (
    <main className="booth-screen error-screen">
      <GrainOverlay />
      <section>
        <p className="error-kicker">Out of service</p>
        <h1>{visibleHeading}</h1>
        <p>{visibleInstruction}</p>
        {detail ? <p className="visually-hidden">{detail}</p> : null}
      </section>
    </main>
  );
}
