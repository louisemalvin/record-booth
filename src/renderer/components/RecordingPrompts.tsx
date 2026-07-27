import type { ReactElement } from 'react';
import { Heart, RefreshCw, Sparkles } from 'lucide-react';

interface RecordingPromptsProps {
  isRevealed?: boolean;
  prompts: readonly string[];
  onReveal?: () => void;
  onShuffle?: () => void;
}

export function RecordingPrompts({
  isRevealed = true,
  prompts,
  onReveal,
  onShuffle
}: RecordingPromptsProps): ReactElement {
  if (!isRevealed) {
    return (
      <section
        className="recording-prompts recording-prompts--collapsed"
        aria-labelledby="recording-prompts-title"
      >
        <div className="recording-prompts-heading">
          <div>
            <h2 id="recording-prompts-title">
              <Heart aria-hidden="true" />
              Idea Bank
              <Heart aria-hidden="true" />
            </h2>
            <p>Only if you would like a starting point.</p>
          </div>
        </div>
        <button type="button" className="recording-prompts-reveal" onClick={onReveal}>
          <Sparkles aria-hidden="true" />
          Give me some ideas
        </button>
      </section>
    );
  }

  return (
    <section className="recording-prompts" aria-labelledby="recording-prompts-title">
      <div className="recording-prompts-heading">
        <div>
          <h2 id="recording-prompts-title">
            <Heart aria-hidden="true" />
            Idea Bank
            <Heart aria-hidden="true" />
          </h2>
          <p>Use one, mix them up, or ignore them.</p>
        </div>
        {onShuffle ? (
          <button type="button" onClick={onShuffle}>
            <RefreshCw aria-hidden="true" />
            More inspiration
          </button>
        ) : null}
      </div>
      <ul>
        {prompts.map((prompt) => (
          <li key={prompt}>{prompt}</li>
        ))}
      </ul>
    </section>
  );
}
