import { describe, expect, it } from 'vitest';
import {
  CAMERA_FRAME_RATE_WINDOW_MS,
  MINIMUM_HEALTHY_CAMERA_FPS,
  calculateRecentFrameRate
} from './camera-frame-health';

describe('camera frame health', () => {
  it('reports a normal preview frame rate as healthy', () => {
    const now = CAMERA_FRAME_RATE_WINDOW_MS;
    const timestamps = Array.from({ length: 75 }, (_, index) => index * 40);

    expect(calculateRecentFrameRate(timestamps, now)).toBe(25);
  });

  it('exposes the severe low-frame-rate condition seen in laggy recordings', () => {
    const now = CAMERA_FRAME_RATE_WINDOW_MS;
    const timestamps = [0, 1_000, 2_000, 3_000];

    expect(calculateRecentFrameRate(timestamps, now)).toBeLessThan(
      MINIMUM_HEALTHY_CAMERA_FPS
    );
  });

  it('ignores frames outside the rolling window', () => {
    expect(calculateRecentFrameRate([0, 500, 1_000], 10_000)).toBe(0);
  });
});

