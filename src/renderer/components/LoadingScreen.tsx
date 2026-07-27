import type { ReactElement } from 'react';
import { GrainOverlay } from './ui/GrainOverlay';

interface LoadingScreenProps {
  message: string;
  isError?: boolean;
}

export function LoadingScreen({
  message,
  isError = false
}: LoadingScreenProps): ReactElement {
  return (
    <main className="booth-screen loading-screen">
      <GrainOverlay />
      <div className={`loading-indicator${isError ? ' is-error' : ''}`} aria-hidden="true" />
      <p role={isError ? 'alert' : 'status'}>{message}</p>
    </main>
  );
}
