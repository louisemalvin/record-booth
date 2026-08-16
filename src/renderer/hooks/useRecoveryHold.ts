import { useCallback, useEffect, useRef } from 'react';

const RECOVERY_HEALTH_HOLD_MS = 2_000;

export function useRecoveryHold(
  eligible: boolean,
  onAdmitted: () => void,
  holdMs = RECOVERY_HEALTH_HOLD_MS,
  resetKey = 0
): { cancel: () => void } {
  const timerRef = useRef<number | null>(null);
  const onAdmittedRef = useRef(onAdmitted);

  useEffect(() => {
    onAdmittedRef.current = onAdmitted;
  }, [onAdmitted]);

  const cancel = useCallback((): void => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    cancel();

    if (!eligible) {
      return undefined;
    }

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      onAdmittedRef.current();
    }, holdMs);

    return undefined;
  }, [cancel, eligible, holdMs, resetKey]);

  useEffect(() => cancel, [cancel]);

  return { cancel };
}
