import { useEffect, useRef, useState, type ReactElement } from 'react';
import laLogoUrl from '../../assets/la-logo.svg';

interface TokenStartControlProps {
  onStart: () => void;
}

const TOKEN_INSERT_DURATION_MS = 560;

export function TokenStartControl({
  onStart
}: TokenStartControlProps): ReactElement {
  const [isInserting, setIsInserting] = useState(false);
  const insertionStartedRef = useRef(false);
  const transitionTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (transitionTimeoutRef.current !== null) {
        window.clearTimeout(transitionTimeoutRef.current);
      }
    };
  }, []);

  const handleInsertToken = (): void => {
    if (insertionStartedRef.current) {
      return;
    }

    insertionStartedRef.current = true;
    setIsInserting(true);

    const reduceMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    transitionTimeoutRef.current = window.setTimeout(
      onStart,
      reduceMotion ? 0 : TOKEN_INSERT_DURATION_MS
    );
  };

  return (
    <div className={`token-machine${isInserting ? ' is-inserting' : ''}`}>
      <button
        type="button"
        className="booth-token"
        aria-label="Insert L and A token to start"
        disabled={isInserting}
        onClick={handleInsertToken}
      >
        <span className="token-inner-ring" aria-hidden="true" />
        <span className="token-glint" aria-hidden="true" />
        <span className="token-crown" aria-hidden="true">
          <i>•</i>
          <i>•</i>
          <b>♥</b>
          <i>•</i>
          <i>•</i>
        </span>
        <img
          className="token-logo"
          src={laLogoUrl}
          alt=""
          aria-hidden="true"
          draggable="false"
        />
        <span className="token-rule" aria-hidden="true" />
        <span className="token-date">29 Aug 2026</span>
      </button>

      <svg
        className="token-direction"
        viewBox="0 0 40 34"
        aria-hidden="true"
        focusable="false"
      >
        <path d="m8 7 12 11L32 7" />
        <path d="m8 17 12 11 12-11" />
      </svg>

      <div className="token-slot" aria-hidden="true">
        <span className="token-slot-frame" />
        <span className="token-slot-aperture" />
        <span className="token-slot-opening token-slot-opening--back" />
        <span className="token-slot-opening token-slot-opening--front" />
      </div>

      <p className="token-prompt">Insert token to start</p>

      <div className="token-prompt-ornament" aria-hidden="true">
        <span />
        <i>♥</i>
        <span />
      </div>
    </div>
  );
}
