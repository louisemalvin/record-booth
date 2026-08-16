export const CAMERA_HEALTH_SAMPLE_MS = 1_000;
export const CAMERA_LOW_FPS_WARMUP_MS = 5_000;
export const CAMERA_FRAME_RATE_WINDOW_MS = 3_000;
export const MINIMUM_HEALTHY_CAMERA_FPS = 8;
export const CAMERA_STALL_TIMEOUT_MS = 4_500;

export function calculateRecentFrameRate(
  frameTimestamps: readonly number[],
  nowMs: number,
  windowMs = CAMERA_FRAME_RATE_WINDOW_MS
): number {
  const recentFrameCount = frameTimestamps.filter(
    (timestamp) => nowMs - timestamp <= windowMs
  ).length;

  return recentFrameCount / (windowMs / 1_000);
}
