import { describe, expect, it } from 'vitest';
import { PREFERRED_MIME_TYPES, selectSupportedMimeType } from './recording';

describe('recording format selection', () => {
  it('selects the first supported WebM format', () => {
    expect(selectSupportedMimeType((mimeType) => mimeType === PREFERRED_MIME_TYPES[1])).toBe(
      PREFERRED_MIME_TYPES[1]
    );
  });

  it('prefers the lower-overhead VP8 encoder for kiosk reliability', () => {
    expect(PREFERRED_MIME_TYPES[0]).toBe('video/webm;codecs=vp8,opus');
  });

  it('returns null when no preferred format is supported', () => {
    expect(selectSupportedMimeType(() => false)).toBeNull();
  });
});
