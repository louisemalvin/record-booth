import type { ReactElement } from 'react';

interface BoothReadoutProps {
  label: string;
  value: string;
  className?: string;
}

export function BoothReadout({
  label,
  value,
  className = ''
}: BoothReadoutProps): ReactElement {
  return (
    <div className={`booth-readout ${className}`}>
      <span className="instrument-label block">{label}</span>
      <strong className="instrument-readout block">{value}</strong>
    </div>
  );
}
