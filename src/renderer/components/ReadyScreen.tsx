import type { ReactElement } from 'react';
import { Video } from 'lucide-react';
import type { AudioLevelReading } from '../audio-level';
import { MicrophoneMeter } from './MicrophoneMeter';
import { RecordingPrompts } from './RecordingPrompts';

interface ReadyScreenProps {
  audioReading: AudioLevelReading;
  canStartRecording: boolean;
  showPrompts: boolean;
  prompts: readonly string[];
  lockedPrompts: readonly string[];
  onRevealPrompts: () => void;
  onClosePrompts: () => void;
  onStartRecording: () => void;
  onShufflePrompts: () => void;
  onTogglePromptLock: (prompt: string) => void;
}

export function ReadyScreen({
  audioReading,
  canStartRecording,
  showPrompts,
  prompts,
  lockedPrompts,
  onRevealPrompts,
  onClosePrompts,
  onStartRecording,
  onShufflePrompts,
  onTogglePromptLock
}: ReadyScreenProps): ReactElement {
  return (
    <div className="session-overlay ready-overlay">
      <h1 className="camera-check-label">Camera check</h1>
      <RecordingPrompts
        isRevealed={showPrompts}
        prompts={prompts}
        lockedPrompts={lockedPrompts}
        onReveal={onRevealPrompts}
        onClose={onClosePrompts}
        onShuffle={onShufflePrompts}
        onTogglePromptLock={onTogglePromptLock}
      />
      <MicrophoneMeter reading={audioReading} distanceCheck />
      <div className="shutter-control">
        <button
          type="button"
          className="shutter-button"
          onClick={onStartRecording}
          disabled={!canStartRecording}
          aria-label="Start recording"
        >
          <Video aria-hidden="true" />
          <span>Start recording</span>
        </button>
      </div>
    </div>
  );
}
