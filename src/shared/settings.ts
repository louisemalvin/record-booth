import type { AppSettings } from './types';

export const DEFAULT_MAXIMUM_DURATION_SECONDS = 120;
export const MINIMUM_DURATION_SECONDS = 10;
export const MAXIMUM_DURATION_SECONDS = 600;
export const DEFAULT_MICROPHONE_GAIN_DB = 6;
export const MINIMUM_MICROPHONE_GAIN_DB = -6;
export const MAXIMUM_MICROPHONE_GAIN_DB = 18;

export const RESERVED_AUDIO_DEVICE_IDS = new Set(['default', 'communications']);

export function isReservedAudioDeviceId(deviceId: string): boolean {
  return RESERVED_AUDIO_DEVICE_IDS.has(deviceId.trim().toLowerCase());
}

export function createDefaultSettings(defaultOutputDirectory = ''): AppSettings {
  return {
    videoDeviceId: '',
    audioDeviceId: '',
    outputDirectory: defaultOutputDirectory,
    maximumDurationSeconds: DEFAULT_MAXIMUM_DURATION_SECONDS,
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
    microphoneGainDb: DEFAULT_MICROPHONE_GAIN_DB
  };
}

export function clampMaximumDuration(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_MAXIMUM_DURATION_SECONDS;
  }

  return Math.min(
    MAXIMUM_DURATION_SECONDS,
    Math.max(MINIMUM_DURATION_SECONDS, Math.round(value))
  );
}

export function clampMicrophoneGainDb(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_MICROPHONE_GAIN_DB;
  }

  return Math.min(
    MAXIMUM_MICROPHONE_GAIN_DB,
    Math.max(MINIMUM_MICROPHONE_GAIN_DB, Math.round(value))
  );
}

export function normalizeSettings(
  input: Partial<AppSettings> | null | undefined,
  defaultOutputDirectory = ''
): AppSettings {
  const defaults = createDefaultSettings(defaultOutputDirectory);
  const candidate = input ?? {};

  return {
    videoDeviceId:
      typeof candidate.videoDeviceId === 'string' ? candidate.videoDeviceId : defaults.videoDeviceId,
    audioDeviceId:
      typeof candidate.audioDeviceId === 'string' &&
      !isReservedAudioDeviceId(candidate.audioDeviceId)
        ? candidate.audioDeviceId
        : defaults.audioDeviceId,
    outputDirectory:
      typeof candidate.outputDirectory === 'string' && candidate.outputDirectory.trim().length > 0
        ? candidate.outputDirectory
        : defaults.outputDirectory,
    maximumDurationSeconds: clampMaximumDuration(
      typeof candidate.maximumDurationSeconds === 'number'
        ? candidate.maximumDurationSeconds
        : defaults.maximumDurationSeconds
    ),
    echoCancellation:
      typeof candidate.echoCancellation === 'boolean'
        ? candidate.echoCancellation
        : defaults.echoCancellation,
    noiseSuppression:
      typeof candidate.noiseSuppression === 'boolean'
        ? candidate.noiseSuppression
        : defaults.noiseSuppression,
    autoGainControl:
      typeof candidate.autoGainControl === 'boolean'
        ? candidate.autoGainControl
        : defaults.autoGainControl,
    microphoneGainDb: clampMicrophoneGainDb(
      typeof candidate.microphoneGainDb === 'number'
        ? candidate.microphoneGainDb
        : defaults.microphoneGainDb
    )
  };
}
