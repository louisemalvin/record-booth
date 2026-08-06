import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement
} from 'react';
import {
  Heart,
  Lock,
  LockOpen,
  RefreshCw,
  Sparkles,
  X
} from 'lucide-react';

const PROMPT_ROW_STAGGER_MS = 30;
const SHUFFLE_EXIT_DURATION_MS = 160;
const SHUFFLE_TOTAL_DURATION_MS = 400;
const REDUCED_MOTION_DURATION_MS = 140;
const TRIGGER_EXIT_DURATION_MS = 110;
const CARD_CLOSE_DURATION_MS = 140;

type ShufflePhase = 'idle' | 'outgoing' | 'incoming' | 'reduced';

interface RecordingPromptsProps {
  isRevealed?: boolean;
  prompts: readonly string[];
  lockedPrompts?: readonly string[];
  onReveal?: () => void;
  onClose?: () => void;
  onShuffle?: () => void;
  onTogglePromptLock?: (prompt: string) => void;
}

export function RecordingPrompts({
  isRevealed = true,
  prompts,
  lockedPrompts = [],
  onReveal,
  onClose,
  onShuffle,
  onTogglePromptLock
}: RecordingPromptsProps): ReactElement {
  const isToggleable = Boolean(onReveal && onClose);
  const lockedPromptSet = new Set(lockedPrompts);
  const areAllPromptsLocked =
    prompts.length > 0 && prompts.every((prompt) => lockedPromptSet.has(prompt));
  const [shufflePhase, setShufflePhase] = useState<ShufflePhase>('idle');
  const [isTriggerOpening, setIsTriggerOpening] = useState(false);
  const [isCardClosing, setIsCardClosing] = useState(false);
  const swapTimerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const triggerExitTimerRef = useRef<number | null>(null);
  const cardCloseTimerRef = useRef<number | null>(null);
  const isShuffling = shufflePhase !== 'idle';
  const cardClassName = [
    'prompts-card',
    isToggleable ? '' : 'prompts-card--locked',
    isCardClosing ? 'prompts-card--closing' : '',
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
      if (triggerExitTimerRef.current !== null) {
        window.clearTimeout(triggerExitTimerRef.current);
      }
      if (cardCloseTimerRef.current !== null) {
        window.clearTimeout(cardCloseTimerRef.current);
      }
    },
    []
  );

  const handleReveal = (): void => {
    if (!onReveal || isTriggerOpening) {
      return;
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onReveal();
      return;
    }

    setIsTriggerOpening(true);
    triggerExitTimerRef.current = window.setTimeout(() => {
      triggerExitTimerRef.current = null;
      setIsTriggerOpening(false);
      onReveal();
    }, TRIGGER_EXIT_DURATION_MS);
  };

  const handleClose = (): void => {
    if (isCardClosing) {
      return;
    }

    if (swapTimerRef.current !== null) {
      window.clearTimeout(swapTimerRef.current);
      swapTimerRef.current = null;
    }
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    setShufflePhase('idle');

    if (
      !onClose ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      onClose?.();
      return;
    }

    setIsCardClosing(true);
    cardCloseTimerRef.current = window.setTimeout(() => {
      cardCloseTimerRef.current = null;
      setIsCardClosing(false);
      onClose();
    }, CARD_CLOSE_DURATION_MS);
  };

  const handleShuffle = (): void => {
    if (!onShuffle || isShuffling || areAllPromptsLocked) {
      return;
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShufflePhase('reduced');
      onShuffle();
      settleTimerRef.current = window.setTimeout(() => {
        settleTimerRef.current = null;
        setShufflePhase('idle');
      }, REDUCED_MOTION_DURATION_MS);
      return;
    }

    setShufflePhase('outgoing');
    swapTimerRef.current = window.setTimeout(() => {
      swapTimerRef.current = null;
      onShuffle();
      setShufflePhase('incoming');
    }, SHUFFLE_EXIT_DURATION_MS);
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      setShufflePhase('idle');
    }, SHUFFLE_TOTAL_DURATION_MS);
  };

  return (
    <div className="prompts-overlay">
      {isToggleable && !isRevealed ? (
        <button
          type="button"
          className={`overlay-chip prompts-toggle${isTriggerOpening ? ' prompts-toggle--opening' : ''}`}
          onClick={handleReveal}
          disabled={isTriggerOpening}
          aria-expanded={false}
          aria-controls="recording-prompts-card"
        >
          <Sparkles aria-hidden="true" />
          Need an idea?
        </button>
      ) : null}

      {isRevealed ? (
        <>
          {isToggleable ? (
            <button
              type="button"
              className="prompts-backdrop"
              onClick={handleClose}
              disabled={isCardClosing}
              aria-label="Close idea bank"
              tabIndex={-1}
            />
          ) : null}
          <section
            id="recording-prompts-card"
            className={cardClassName}
            aria-labelledby="recording-prompts-title"
            aria-busy={isShuffling || isCardClosing}
          >
            <div className="prompts-card-heading">
              <div>
                <div className="prompts-card-rule" aria-hidden="true">
                  <span />
                  <Heart />
                  <span />
                </div>
                <h2 id="recording-prompts-title">Some ideas to talk about</h2>
              </div>
              {isToggleable ? (
                <button
                  type="button"
                  className="prompts-close"
                  onClick={handleClose}
                  disabled={isCardClosing}
                  aria-label="Close idea bank"
                >
                  <X aria-hidden="true" />
                </button>
              ) : null}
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
                  <span aria-hidden="true">0{index + 1}</span>
                  <p>{prompt}</p>
                  {onTogglePromptLock ? (
                    <button
                      type="button"
                      className="prompt-lock"
                      onClick={() => onTogglePromptLock(prompt)}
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
                  ) : null}
                </li>
              ))}
            </ul>
            {onShuffle ? (
              <button
                type="button"
                className="prompts-shuffle"
                onClick={handleShuffle}
                disabled={isShuffling || areAllPromptsLocked}
              >
                <RefreshCw aria-hidden="true" />
                {areAllPromptsLocked ? 'All ideas locked' : 'More ideas'}
              </button>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  );
}
