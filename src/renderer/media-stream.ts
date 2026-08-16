export const MEDIA_STREAM_OPEN_TIMEOUT_MS = 6_000;

export class MediaStreamOpenTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`Media device did not open within ${timeoutMs} ms.`);
    this.name = 'MediaStreamOpenTimeoutError';
  }
}

export function requestMediaStreamWithTimeout(
  request: () => Promise<MediaStream>,
  timeoutMs = MEDIA_STREAM_OPEN_TIMEOUT_MS
): Promise<MediaStream> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timeout = globalThis.setTimeout(() => {
      settled = true;
      reject(new MediaStreamOpenTimeoutError(timeoutMs));
    }, timeoutMs);

    let requestPromise: Promise<MediaStream>;

    try {
      requestPromise = request();
    } catch (error) {
      globalThis.clearTimeout(timeout);
      reject(error);
      return;
    }

    void requestPromise.then(
      (stream) => {
        if (settled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        settled = true;
        globalThis.clearTimeout(timeout);
        resolve(stream);
      },
      (error: unknown) => {
        if (settled) {
          return;
        }

        settled = true;
        globalThis.clearTimeout(timeout);
        reject(error);
      }
    );
  });
}

export function createVideoTrackConstraints(
  deviceId: string
): MediaTrackConstraints {
  return {
    deviceId: { exact: deviceId },
    width: { ideal: 1280 },
    height: { ideal: 720 },
    aspectRatio: { ideal: 16 / 9 },
    frameRate: { ideal: 30, max: 30 }
  };
}

export function createAudioTrackConstraints(
  deviceId: string,
  processing: {
    echoCancellation: boolean;
    noiseSuppression: boolean;
    autoGainControl: boolean;
  }
): MediaTrackConstraints {
  return {
    deviceId: { exact: deviceId },
    echoCancellation: processing.echoCancellation,
    noiseSuppression: processing.noiseSuppression,
    autoGainControl: processing.autoGainControl
  };
}
