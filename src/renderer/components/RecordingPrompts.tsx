import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement
} from 'react';
import { Lock, LockOpen } from 'lucide-react';
import {
  drawRecordingPrompts,
  reshuffleRecordingPrompts
} from '../recording-prompts';

const PROMPT_ROW_STAGGER_MS = 30;
const SHUFFLE_EXIT_DURATION_MS = 160;
const SHUFFLE_TOTAL_DURATION_MS = 400;
const REDUCED_MOTION_DURATION_MS = 140;
const PANEL_REVEAL_DURATION_MS = 140;

type ShufflePhase = 'idle' | 'outgoing' | 'incoming' | 'reduced';

export function RecordingPrompts(): ReactElement {
  const [isRevealed, setIsRevealed] = useState(false);
  const [prompts, setPrompts] = useState<string[]>(() => drawRecordingPrompts());
  const [lockedPrompts, setLockedPrompts] = useState<string[]>([]);
  const lockedPromptSet = new Set(lockedPrompts);
  const areAllPromptsLocked =
    prompts.length > 0 && prompts.every((prompt) => lockedPromptSet.has(prompt));
  const [shufflePhase, setShufflePhase] = useState<ShufflePhase>('idle');
  const [isRevealAnimating, setIsRevealAnimating] = useState(false);
  const swapTimerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const revealTimerRef = useRef<number | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const wasRevealedForTriggerRef = useRef(isRevealed);
  const isShuffling = shufflePhase !== 'idle';
  const cardClassName = [
    'prompts-card',
    isRevealed ? '' : 'prompts-card--concealed',
    'prompts-card--interactive',
    isShuffling ? 'prompts-card--shuffling' : '',
    shufflePhase === 'idle' ? '' : `prompts-card--shuffle-${shufflePhase}`
  ]
    .filter(Boolean)
    .join(' ');

  useEffect(
    () => () => {
      if (swapTimerRef.current !== null) {
        window.clearTimeout(swapTimerRef.current);
      }
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
      if (revealTimerRef.current !== null) {
        window.clearTimeout(revealTimerRef.current);
      }
    },
    []
  );

  const handleReveal = (): void => {
    setIsRevealAnimating(true);
    setIsRevealed(true);
    revealTimerRef.current = window.setTimeout(() => {
      revealTimerRef.current = null;
      setIsRevealAnimating(false);
    }, PANEL_REVEAL_DURATION_MS);
  };

  const handleClose = useCallback((): void => {
    if (swapTimerRef.current !== null) {
      window.clearTimeout(swapTimerRef.current);
      swapTimerRef.current = null;
    }
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    setShufflePhase('idle');
    setIsRevealAnimating(false);
    setIsRevealed(false);
  }, []);

  const handleShuffle = (): void => {
    if (isShuffling || areAllPromptsLocked) {
      return;
    }

    const shufflePrompts = (): void => {
      setPrompts((currentPrompts) =>
        reshuffleRecordingPrompts(currentPrompts, lockedPrompts, Math.random)
      );
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShufflePhase('reduced');
      shufflePrompts();
      settleTimerRef.current = window.setTimeout(() => {
        settleTimerRef.current = null;
        setShufflePhase('idle');
      }, REDUCED_MOTION_DURATION_MS);
      return;
    }

    setShufflePhase('outgoing');
    swapTimerRef.current = window.setTimeout(() => {
      swapTimerRef.current = null;
      shufflePrompts();
      setShufflePhase('incoming');
    }, SHUFFLE_EXIT_DURATION_MS);
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      setShufflePhase('idle');
    }, SHUFFLE_TOTAL_DURATION_MS);
  };

  const handleToggle = (): void => {
    if (!isRevealed) {
      handleReveal();
    } else {
      handleShuffle();
    }
  };

  const handleTogglePromptLock = (prompt: string): void => {
    setLockedPrompts((current) =>
      current.includes(prompt)
        ? current.filter((candidate) => candidate !== prompt)
        : [...current, prompt]
    );
  };

  useEffect(() => {
    if (!isRevealed) {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        handleClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleClose, isRevealed]);

  useEffect(() => {
    const wasRevealed = wasRevealedForTriggerRef.current;
    wasRevealedForTriggerRef.current = isRevealed;

    if (!wasRevealed || isRevealed) {
      return undefined;
    }

    const frame = window.requestAnimationFrame(() => {
      triggerRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isRevealed]);

  return (
    <div
      className={`prompts-overlay prompts-overlay--rail${isRevealAnimating ? ' prompts-overlay--revealing' : ''}`}
    >
      <section
        id="recording-prompts-card"
        className={cardClassName}
        aria-labelledby="recording-prompts-title"
        aria-busy={isShuffling}
        aria-hidden={!isRevealed}
        inert={!isRevealed}
      >
        <div className="prompts-card-heading">
          <div>
            <h2 id="recording-prompts-title">Ideas</h2>
          </div>
        </div>
        <ul aria-live="polite">
          {prompts.map((prompt, index) => (
            <li
              key={prompt}
              className={lockedPromptSet.has(prompt) ? 'is-locked' : undefined}
              style={
                {
                  animationDelay: `${index * PROMPT_ROW_STAGGER_MS}ms`
                } as CSSProperties
              }
            >
              <p>{prompt}</p>
              <button
                type="button"
                className="prompt-lock"
                onClick={() => handleTogglePromptLock(prompt)}
                disabled={isShuffling}
                aria-label={`${lockedPromptSet.has(prompt) ? 'Unlock' : 'Lock'} idea: ${prompt}`}
                aria-pressed={lockedPromptSet.has(prompt)}
              >
                {lockedPromptSet.has(prompt) ? (
                  <Lock aria-hidden="true" />
                ) : (
                  <LockOpen aria-hidden="true" />
                )}
              </button>
            </li>
          ))}
        </ul>
      </section>
      <button
        ref={triggerRef}
        type="button"
        className={`overlay-chip prompts-toggle${isRevealed ? ' prompts-toggle--active' : ''}`}
        onClick={handleToggle}
        aria-label={
          !isRevealed
            ? 'Show message ideas'
            : areAllPromptsLocked
              ? 'All message ideas are locked'
              : 'Show more message ideas'
        }
        aria-expanded={isRevealed}
        aria-controls="recording-prompts-card"
      >
        <span className="prompts-toggle-icon" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="prompts-toggle-copy">
          <strong>{isRevealed ? '(MORE) ' : ''}Ideas</strong>
        </span>
        <span className="prompts-toggle-led" aria-hidden="true" />
      </button>
    </div>
  );
}
