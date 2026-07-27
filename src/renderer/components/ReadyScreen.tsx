import type { ReactElement } from 'react';
import { CameraPreview } from './CameraPreview';
import { MicrophoneMeter } from './MicrophoneMeter';

interface ReadyScreenProps {
  videoStream: MediaStream | null;
  audioLevel: number;
  onStartRecording: () => void;
  onCancel: () => void;
}

export function ReadyScreen({
  videoStream,
  audioLevel,
  onStartRecording,
  onCancel
}: ReadyScreenProps): ReactElement {
  return (
    <main className="min-h-screen bg-slate-900 p-6 text-white">
      <div className="mx-auto flex max-w-5xl flex-col gap-5">
        <CameraPreview stream={videoStream} className="rounded" />
        <MicrophoneMeter level={audioLevel} />
        <p className="text-center text-lg text-slate-200">
          Not sure what to say?
          <br />
          Share a favourite memory, some advice, or simply say hello.
        </p>
        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            className="rounded bg-blue-500 px-8 py-4 text-xl font-semibold hover:bg-blue-400"
            onClick={onStartRecording}
          >
            Start Recording
          </button>
          <button
            type="button"
            className="rounded border border-slate-400 px-5 py-3 text-slate-200 hover:bg-slate-800"
            onClick={onCancel}
          >
            Cancel
          </button>
        </div>
      </div>
    </main>
  );
}
