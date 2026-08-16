export const PREFERRED_MIME_TYPES = [
  'video/webm;codecs=vp8,opus',
  'video/webm;codecs=vp9,opus',
  'video/webm'
] as const;

export const VIDEO_BITS_PER_SECOND = 4_000_000;
export const AUDIO_BITS_PER_SECOND = 128_000;
export const RECORDER_TIMESLICE_MS = 1_000;

export function isSupportedRecordingMimeType(mimeType: string): boolean {
  const normalized = mimeType.trim().toLowerCase();

  return PREFERRED_MIME_TYPES.some((candidate) => candidate === normalized);
}

export function getRecordingExtension(mimeType: string): string {
  return mimeType.toLowerCase().startsWith('video/webm') ? 'webm' : 'webm';
}

export function selectSupportedMimeType(
  isTypeSupported: (mimeType: string) => boolean
): string | null {
  return PREFERRED_MIME_TYPES.find((mimeType) => isTypeSupported(mimeType)) ?? null;
}
