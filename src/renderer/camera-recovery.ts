export const CAMERA_STALL_TIMEOUT_MS = 4_500;
export const CAMERA_RECOVERY_WINDOW_MS = 120_000;
export const CAMERA_RECOVERY_COOLDOWN_MS = 8_000;
export const MAX_CAMERA_RECOVERY_ATTEMPTS = 3;

export interface CameraRecoveryDecision {
  allowed: boolean;
  attempts: number[];
  retryAfterMs: number;
}

export function decideCameraRecovery(
  previousAttempts: readonly number[],
  nowMs: number
): CameraRecoveryDecision {
  const attempts = previousAttempts.filter(
    (attemptedAt) => nowMs - attemptedAt < CAMERA_RECOVERY_WINDOW_MS
  );
  const latestAttempt = attempts.at(-1);
  const retryAfterMs =
    latestAttempt === undefined
      ? 0
      : Math.max(0, CAMERA_RECOVERY_COOLDOWN_MS - (nowMs - latestAttempt));
  const allowed =
    attempts.length < MAX_CAMERA_RECOVERY_ATTEMPTS && retryAfterMs === 0;

  return {
    allowed,
    attempts: allowed ? [...attempts, nowMs] : attempts,
    retryAfterMs
  };
}

