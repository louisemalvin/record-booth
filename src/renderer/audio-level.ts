export const MIN_METER_DBFS = -60;
export const MAX_METER_DBFS = -6;
export const SILENCE_DBFS = -58;
export const QUIET_SPEECH_DBFS = -32;
export const HOT_SIGNAL_DBFS = -10;
export const CLIPPING_DBFS = -1.5;

export type AudioSignalStatus = 'silent' | 'quiet' | 'good' | 'hot' | 'clipping';

export interface AudioLevelReading {
  level: number;
  peakLevel: number;
  rmsDbfs: number;
  peakDbfs: number;
  status: AudioSignalStatus;
}

export const EMPTY_AUDIO_LEVEL: AudioLevelReading = {
  level: 0,
  peakLevel: 0,
  rmsDbfs: Number.NEGATIVE_INFINITY,
  peakDbfs: Number.NEGATIVE_INFINITY,
  status: 'silent'
};

export function amplitudeToDbfs(amplitude: number): number {
  if (!Number.isFinite(amplitude) || amplitude <= 0) {
    return Number.NEGATIVE_INFINITY;
  }

  return 20 * Math.log10(Math.min(1, amplitude));
}

export function dbfsToMeterLevel(dbfs: number): number {
  if (!Number.isFinite(dbfs)) {
    return 0;
  }

  return Math.min(
    1,
    Math.max(0, (dbfs - MIN_METER_DBFS) / (MAX_METER_DBFS - MIN_METER_DBFS))
  );
}

export function getAudioSignalStatus(
  rmsDbfs: number,
  peakDbfs: number
): AudioSignalStatus {
  if (peakDbfs >= CLIPPING_DBFS) {
    return 'clipping';
  }

  if (rmsDbfs >= HOT_SIGNAL_DBFS) {
    return 'hot';
  }

  if (rmsDbfs >= QUIET_SPEECH_DBFS) {
    return 'good';
  }

  if (rmsDbfs >= SILENCE_DBFS) {
    return 'quiet';
  }

  return 'silent';
}

export function analyseAudioSamples(samples: Float32Array): AudioLevelReading {
  if (samples.length === 0) {
    return EMPTY_AUDIO_LEVEL;
  }

  let sumSquares = 0;
  let peak = 0;

  for (const sample of samples) {
    const absolute = Math.abs(sample);
    sumSquares += sample * sample;
    peak = Math.max(peak, absolute);
  }

  const rmsDbfs = amplitudeToDbfs(Math.sqrt(sumSquares / samples.length));
  const peakDbfs = amplitudeToDbfs(peak);

  return {
    level: dbfsToMeterLevel(rmsDbfs),
    peakLevel: dbfsToMeterLevel(peakDbfs),
    rmsDbfs,
    peakDbfs,
    status: getAudioSignalStatus(rmsDbfs, peakDbfs)
  };
}

