import type { ReactElement } from 'react';

interface MicrophoneMeterProps {
  level: number;
  showLabel?: boolean;
}

export function MicrophoneMeter({ level, showLabel = false }: MicrophoneMeterProps): ReactElement {
  const percentage = Math.round(Math.min(1, Math.max(0, level)) * 100);

  return (
    <div className="w-full">
      {showLabel ? <div className="mb-1 text-sm font-medium">Microphone level</div> : null}
      <div
        className="h-4 w-full overflow-hidden rounded bg-slate-200"
        role="meter"
        aria-label="Microphone level"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
      >
        <div
          className="h-full bg-green-500 transition-[width] duration-75"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
