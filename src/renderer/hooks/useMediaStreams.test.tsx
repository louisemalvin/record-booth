import { act, create } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMediaStreams } from './useMediaStreams';

interface FakeTrack {
  kind: 'audio' | 'video';
  readyState: MediaStreamTrackState;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  getSettings?: () => MediaTrackSettings;
  contentHint?: string;
}

function track(kind: 'audio' | 'video'): FakeTrack {
  return {
    kind,
    readyState: 'live',
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    stop: vi.fn(),
    getSettings: () => ({ width: 1280, height: 720, frameRate: 30 }),
    contentHint: ''
  };
}

function stream(nextTrack: FakeTrack): MediaStream {
  return {
    getTracks: () => [nextTrack],
    getVideoTracks: () => (nextTrack.kind === 'video' ? [nextTrack] : []),
    getAudioTracks: () => (nextTrack.kind === 'audio' ? [nextTrack] : [])
  } as unknown as MediaStream;
}

interface HarnessProps {
  audioDeviceId: string;
  onTrackEnded: (kind: 'video' | 'audio') => void;
  expose: (value: ReturnType<typeof useMediaStreams>) => void;
}

function StreamsHarness({ audioDeviceId, onTrackEnded, expose }: HarnessProps): null {
  expose(
    useMediaStreams({
      enabled: true,
      videoDeviceId: 'camera-1',
      audioDeviceId,
      echoCancellation: false,
      noiseSuppression: true,
      autoGainControl: false,
      onTrackEnded
    })
  );
  return null;
}

describe('exact media stream selection', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('requests exact camera and named microphone constraints without fallback', async () => {
    const requests: MediaStreamConstraints[] = [];
    const getUserMedia = vi.fn().mockImplementation(async (constraints: MediaStreamConstraints) => {
      requests.push(constraints);
      return stream(constraints.video ? track('video') : track('audio'));
    });
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    const onTrackEnded = vi.fn();
    let renderer: ReturnType<typeof create>;

    await act(async () => {
      renderer = create(
        <StreamsHarness
          audioDeviceId="microphone-1"
          onTrackEnded={onTrackEnded}
          expose={vi.fn()}
        />
      );
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(requests).toContainEqual({
      video: {
        deviceId: { exact: 'camera-1' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
        aspectRatio: { ideal: 16 / 9 },
        frameRate: { ideal: 30, max: 30 }
      },
      audio: false
    });
    expect(requests).toContainEqual({
      video: false,
      audio: {
        deviceId: { exact: 'microphone-1' },
        echoCancellation: false,
        noiseSuppression: true,
        autoGainControl: false
      }
    });
    renderer!.unmount();
  });

  it('never requests a reserved microphone alias as a selected source', async () => {
    const getUserMedia = vi.fn().mockImplementation(async (constraints: MediaStreamConstraints) =>
      stream(track(constraints.video ? 'video' : 'audio'))
    );
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    const onTrackEnded = vi.fn();
    let renderer: ReturnType<typeof create>;

    await act(async () => {
      renderer = create(
        <StreamsHarness
          audioDeviceId="default"
          onTrackEnded={onTrackEnded}
          expose={vi.fn()}
        />
      );
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(getUserMedia.mock.calls[0]?.[0]).toMatchObject({
      video: { deviceId: { exact: 'camera-1' } },
      audio: false
    });
    renderer!.unmount();
  });
});
