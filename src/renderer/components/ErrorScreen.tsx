import type { ReactElement } from 'react';
import type { FaultReason } from '../state/app-reducer';
import { faultPresentation } from '../state/app-reducer';
import { GrainOverlay } from './ui/GrainOverlay';

interface ErrorScreenProps {
  reason?: FaultReason;
}

export function ErrorScreen({ reason = 'recording-failed' }: ErrorScreenProps): ReactElement {
  const { heading, instruction } = faultPresentation(reason);

  return (
    <main className="booth-screen error-screen">
      <GrainOverlay />
      <section>
        <p className="error-kicker">Out of service</p>
        <h1>{heading}</h1>
        <p>{instruction}</p>
      </section>
    </main>
  );
}
