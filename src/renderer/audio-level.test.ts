import { describe, expect, it } from 'vitest';
import {
  amplitudeToDbfs,
  analyseAudioSamples,
  dbfsToMeterLevel,
  getAudioSignalStatus
} from './audio-level';

describe('audio level analysis', () => {
  it('converts amplitudes to dBFS', () => {
    expect(amplitudeToDbfs(1)).toBe(0);
    expect(amplitudeToDbfs(0.5)).toBeCloseTo(-6.02, 2);
    expect(amplitudeToDbfs(0)).toBe(Number.NEGATIVE_INFINITY);
  });

  it('maps the useful voice range onto the meter', () => {
    expect(dbfsToMeterLevel(-60)).toBe(0);
    expect(dbfsToMeterLevel(-33)).toBe(0.5);
    expect(dbfsToMeterLevel(-6)).toBe(1);
  });

  it('classifies quiet, useful, hot, and clipping signals', () => {
    expect(getAudioSignalStatus(-70, -65)).toBe('silent');
    expect(getAudioSignalStatus(-40, -20)).toBe('quiet');
    expect(getAudioSignalStatus(-22, -8)).toBe('good');
    expect(getAudioSignalStatus(-8, -3)).toBe('hot');
    expect(getAudioSignalStatus(-18, -1)).toBe('clipping');
  });

  it('returns RMS, peak, and status from time-domain samples', () => {
    const reading = analyseAudioSamples(Float32Array.from([0.25, -0.25, 0.25, -0.25]));

    expect(reading.rmsDbfs).toBeCloseTo(-12.04, 2);
    expect(reading.peakDbfs).toBeCloseTo(-12.04, 2);
    expect(reading.level).toBeGreaterThan(0.8);
    expect(reading.status).toBe('good');
  });
});

