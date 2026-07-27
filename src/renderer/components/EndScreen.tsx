import type { ReactElement } from 'react';

interface EndScreenProps {
  remainingSeconds: number;
}

export function EndScreen({ remainingSeconds }: EndScreenProps): ReactElement {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-900 p-6 text-center text-white">
      <section>
        <h1 className="mb-8 text-5xl font-semibold">Thank you!</h1>
        <div className="text-7xl font-bold" aria-live="polite">
          {remainingSeconds}
        </div>
      </section>
    </main>
  );
}
