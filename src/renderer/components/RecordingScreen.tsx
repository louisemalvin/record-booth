import type { ReactElement } from 'react';
import { CameraPreview } from './CameraPreview';

interface RecordingScreenProps {
  videoStream: MediaStream | null;
  remainingSeconds: number;
  onStop: () => void;
}

function formatRemainingTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function RecordingScreen({
  videoStream,
  remainingSeconds,
  onStop
}: RecordingScreenProps): ReactElement {
  return (
    <main className="min-h-screen bg-slate-900 p-6 text-white">
      <div className="mx-auto flex max-w-5xl flex-col gap-5">
        <CameraPreview stream={videoStream} className="rounded" />
        <div className="flex items-center justify-between text-2xl">
          <span className="flex items-center gap-2 text-red-400">
            <span className="h-4 w-4 rounded-full bg-red-500" aria-hidden="true" />
            REC
          </span>
          <span aria-live="polite">{formatRemainingTime(remainingSeconds)}</span>
        </div>
        <button
          type="button"
          className="self-center rounded bg-red-600 px-10 py-4 text-xl font-semibold hover:bg-red-500"
          onClick={onStop}
        >
          Stop
        </button>
      </div>
    </main>
  );
}
