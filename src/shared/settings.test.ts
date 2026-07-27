import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MAXIMUM_DURATION_SECONDS,
  MAXIMUM_DURATION_SECONDS,
  MINIMUM_DURATION_SECONDS,
  clampMaximumDuration,
  normalizeSettings
} from './settings';

describe('settings', () => {
  it('creates defaults with the configured output directory', () => {
    const settings = normalizeSettings(undefined, '/tmp/wedding-booth');

    expect(settings.outputDirectory).toBe('/tmp/wedding-booth');
    expect(settings.maximumDurationSeconds).toBe(DEFAULT_MAXIMUM_DURATION_SECONDS);
    expect(settings.echoCancellation).toBe(false);
  });

  it('clamps maximum duration to the prototype bounds', () => {
    expect(clampMaximumDuration(1)).toBe(MINIMUM_DURATION_SECONDS);
    expect(clampMaximumDuration(999)).toBe(MAXIMUM_DURATION_SECONDS);
    expect(clampMaximumDuration(Number.NaN)).toBe(DEFAULT_MAXIMUM_DURATION_SECONDS);
  });

  it('repairs malformed persisted values', () => {
    const settings = normalizeSettings(
      {
        videoDeviceId: 42 as unknown as string,
        audioDeviceId: 'audio-1',
        outputDirectory: '',
        maximumDurationSeconds: 33.4,
        echoCancellation: 'yes' as unknown as boolean
      },
      '/tmp/default'
    );

    expect(settings.videoDeviceId).toBe('');
    expect(settings.audioDeviceId).toBe('audio-1');
    expect(settings.outputDirectory).toBe('/tmp/default');
    expect(settings.maximumDurationSeconds).toBe(33);
    expect(settings.echoCancellation).toBe(false);
  });
});
