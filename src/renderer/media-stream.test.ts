import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MEDIA_STREAM_OPEN_TIMEOUT_MS,
  createAudioTrackConstraints,
  createPreferredVideoTrackConstraints,
  createVideoTrackConstraints,
  requestMediaStreamWithTimeout
} from './media-stream';

function createFakeStream() {
  const stop = vi.fn();
  const stream = {
    getTracks: () => [{ stop }]
  } as unknown as MediaStream;

  return { stream, stop };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('requestMediaStreamWithTimeout', () => {
  it('returns a stream that opens before the deadline', async () => {
    const { stream, stop } = createFakeStream();

    await expect(
      requestMediaStreamWithTimeout(() => Promise.resolve(stream))
    ).resolves.toBe(stream);
    expect(stop).not.toHaveBeenCalled();
  });

  it('rejects a wedged request and stops a stream that arrives late', async () => {
    vi.useFakeTimers();
    const { stream, stop } = createFakeStream();
    let resolveRequest: ((value: MediaStream) => void) | undefined;
    const request = new Promise<MediaStream>((resolve) => {
      resolveRequest = resolve;
    });
    const result = requestMediaStreamWithTimeout(() => request);
    const rejection = expect(result).rejects.toThrow(
      `Media device did not open within ${MEDIA_STREAM_OPEN_TIMEOUT_MS} ms.`
    );

    await vi.advanceTimersByTimeAsync(MEDIA_STREAM_OPEN_TIMEOUT_MS);
    await rejection;
    resolveRequest?.(stream);
    await Promise.resolve();

    expect(stop).toHaveBeenCalledOnce();
  });
});

describe('createVideoTrackConstraints', () => {
  it('always requires an exact selected camera ID', () => {
    expect(createVideoTrackConstraints('')).toMatchObject({ deviceId: { exact: '' } });
  });

  it('does not force a resolution before inspecting the selected camera', () => {
    expect(createVideoTrackConstraints('camera-1')).toEqual({
      deviceId: { exact: 'camera-1' }
    });
  });

  it('derives the preferred resolution from the selected camera capabilities', () => {
    expect(
      createPreferredVideoTrackConstraints({
        width: { min: 320, max: 1920 },
        height: { min: 180, max: 1080 }
      })
    ).toEqual({
      width: { ideal: 1920 },
      height: { ideal: 1080 },
      aspectRatio: { ideal: 16 / 9 }
    });
  });

  it('does not invent dimensions when the camera does not report them', () => {
    expect(createPreferredVideoTrackConstraints({})).toEqual({
      aspectRatio: { ideal: 16 / 9 }
    });
  });
});

describe('createAudioTrackConstraints', () => {
  it('always requires the exact configured microphone ID', () => {
    expect(
      createAudioTrackConstraints('physical-microphone', {
        echoCancellation: false,
        noiseSuppression: true,
        autoGainControl: false
      })
    ).toEqual({
      deviceId: { exact: 'physical-microphone' },
      echoCancellation: false,
      noiseSuppression: true,
      autoGainControl: false
    });
  });
});
