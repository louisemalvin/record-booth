import type { ReactElement } from 'react';
import { Video } from 'lucide-react';
import { MicrophoneMeter } from './MicrophoneMeter';
import { RecordingPrompts } from './RecordingPrompts';
import { BoothButton } from './ui/BoothButton';

interface ReadyScreenProps {
  audioLevel: number;
  showPrompts: boolean;
  prompts: readonly string[];
  onRevealPrompts: () => void;
  onStartRecording: () => void;
  onShufflePrompts: () => void;
}

export function ReadyScreen({
  audioLevel,
  showPrompts,
  prompts,
  onRevealPrompts,
  onStartRecording,
  onShufflePrompts
}: ReadyScreenProps): ReactElement {
  return (
    <aside className="camera-control-rail ready-control-rail">
      <h1 className="ready-heading">Before you begin</h1>
      <section className="ready-card">
        <RecordingPrompts
          isRevealed={showPrompts}
          prompts={prompts}
          onReveal={onRevealPrompts}
          onShuffle={onShufflePrompts}
        />
        <div className="ready-card-divider" aria-hidden="true" />
        <MicrophoneMeter level={audioLevel} distanceCheck />
        <BoothButton onClick={onStartRecording}>
          <Video aria-hidden="true" className="start-record-icon" />
          Start recording
        </BoothButton>
      </section>
    </aside>
  );
}
