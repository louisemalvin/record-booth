import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MICROPHONE_GAIN_DB,
  DEFAULT_MAXIMUM_DURATION_SECONDS,
  MAXIMUM_MICROPHONE_GAIN_DB,
  MAXIMUM_DURATION_SECONDS,
  MINIMUM_MICROPHONE_GAIN_DB,
  MINIMUM_DURATION_SECONDS,
  clampMicrophoneGainDb,
  clampMaximumDuration,
  normalizeSettings
} from './settings';

describe('settings', () => {
  it('creates defaults with the configured output directory', () => {
    const settings = normalizeSettings(undefined, '/tmp/wedding-booth');

    expect(settings.outputDirectory).toBe('/tmp/wedding-booth');
    expect(settings.maximumDurationSeconds).toBe(DEFAULT_MAXIMUM_DURATION_SECONDS);
    expect(settings.echoCancellation).toBe(false);
    expect(settings.microphoneGainDb).toBe(DEFAULT_MICROPHONE_GAIN_DB);
  });

  it('clamps microphone gain to the safe processor range', () => {
    expect(clampMicrophoneGainDb(-100)).toBe(MINIMUM_MICROPHONE_GAIN_DB);
    expect(clampMicrophoneGainDb(100)).toBe(MAXIMUM_MICROPHONE_GAIN_DB);
    expect(clampMicrophoneGainDb(Number.NaN)).toBe(DEFAULT_MICROPHONE_GAIN_DB);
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
        echoCancellation: 'yes' as unknown as boolean,
        microphoneGainDb: 99
      },
      '/tmp/default'
    );

    expect(settings.videoDeviceId).toBe('');
    expect(settings.audioDeviceId).toBe('audio-1');
    expect(settings.outputDirectory).toBe('/tmp/default');
    expect(settings.maximumDurationSeconds).toBe(33);
    expect(settings.echoCancellation).toBe(false);
    expect(settings.microphoneGainDb).toBe(MAXIMUM_MICROPHONE_GAIN_DB);
  });

  it('treats reserved microphone aliases as unconfigured', () => {
    expect(normalizeSettings({ audioDeviceId: 'default' }).audioDeviceId).toBe('');
    expect(normalizeSettings({ audioDeviceId: 'communications' }).audioDeviceId).toBe('');
  });
});
