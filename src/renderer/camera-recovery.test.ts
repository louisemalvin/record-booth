import { describe, expect, it } from 'vitest';
import {
  CAMERA_RECOVERY_COOLDOWN_MS,
  CAMERA_RECOVERY_WINDOW_MS,
  MAX_CAMERA_RECOVERY_ATTEMPTS,
  decideCameraRecovery
} from './camera-recovery';

describe('camera recovery policy', () => {
  it('allows an initial recovery attempt', () => {
    const decision = decideCameraRecovery([], 1_000);

    expect(decision.allowed).toBe(true);
    expect(decision.attempts).toEqual([1_000]);
  });

  it('enforces a cooldown between attempts', () => {
    const decision = decideCameraRecovery([1_000], 1_000 + CAMERA_RECOVERY_COOLDOWN_MS - 1);

    expect(decision.allowed).toBe(false);
    expect(decision.retryAfterMs).toBe(1);
  });

  it('bounds recoveries within the rolling window', () => {
    const attempts = Array.from(
      { length: MAX_CAMERA_RECOVERY_ATTEMPTS },
      (_, index) => index * CAMERA_RECOVERY_COOLDOWN_MS
    );
    const decision = decideCameraRecovery(
      attempts,
      MAX_CAMERA_RECOVERY_ATTEMPTS * CAMERA_RECOVERY_COOLDOWN_MS
    );

    expect(decision.allowed).toBe(false);
  });

  it('forgets attempts outside the rolling window', () => {
    const decision = decideCameraRecovery([0, 1_000, 2_000], CAMERA_RECOVERY_WINDOW_MS + 2_001);

    expect(decision.allowed).toBe(true);
    expect(decision.attempts).toEqual([CAMERA_RECOVERY_WINDOW_MS + 2_001]);
  });
});

