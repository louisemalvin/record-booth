import type { ReactElement } from 'react';

interface IdleScreenProps {
  onStart: () => void;
}

export function IdleScreen({ onStart }: IdleScreenProps): ReactElement {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-900 p-6 text-white">
      <section className="text-center">
        <h1 className="mb-8 text-4xl font-semibold">Leave us a message</h1>
        <button
          type="button"
          className="rounded bg-blue-500 px-12 py-6 text-2xl font-semibold hover:bg-blue-400"
          onClick={onStart}
        >
          Start
        </button>
      </section>
    </main>
  );
}
