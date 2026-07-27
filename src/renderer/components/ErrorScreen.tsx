import type { ReactElement } from 'react';

export function ErrorScreen(): ReactElement {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-900 p-6 text-center text-white">
      <p className="text-3xl">Please ask the organiser for help.</p>
    </main>
  );
}
