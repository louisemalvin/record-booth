import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RecorderController, StopReason } from './useRecorder';
import { useRecorder } from './useRecorder';

interface FakeTrack {
  kind: 'audio' | 'video';
  readyState: MediaStreamTrackState;
}

class FakeMediaStream {
  constructor(private readonly tracks: FakeTrack[] = []) {}

  getVideoTracks(): FakeTrack[] {
    return this.tracks.filter((track) => track.kind === 'video');
  }

  getAudioTracks(): FakeTrack[] {
    return this.tracks.filter((track) => track.kind === 'audio');
  }
}

class FakeMediaRecorder {
  static instances: FakeMediaRecorder[] = [];

  static isTypeSupported(): boolean {
    return true;
  }

  state: RecordingState = 'inactive';
  mimeType: string;
  ondataavailable: ((event: BlobEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onstop: (() => void) | null = null;
  stopCalls = 0;

  constructor(_stream: MediaStream, options?: MediaRecorderOptions) {
    this.mimeType = options?.mimeType ?? '';
    FakeMediaRecorder.instances.push(this);
  }

  start(): void {
    this.state = 'recording';
  }

  stop(): void {
    this.stopCalls += 1;
    this.state = 'inactive';
    this.onstop?.();
  }

  pause(): void {
    this.state = 'paused';
  }

  resume(): void {
    this.state = 'recording';
  }
}

interface HarnessProps {
  onStopRequested: (reason: StopReason) => void;
  videoStream: MediaStream;
  audioStream: MediaStream;
  expose: (controller: RecorderController) => void;
}

function RecorderHarness({
  onStopRequested,
  videoStream,
  audioStream,
  expose
}: HarnessProps): null {
  expose(
    useRecorder({
      videoStream,
      audioStream,
      maximumDurationSeconds: 120,
      onStopRequested,
      onError: vi.fn(),
      onFinalizationError: vi.fn()
    })
  );

  return null;
}

describe('useRecorder lifecycle', () => {
  const startRecordingFile = vi.fn().mockResolvedValue({ sessionId: 'session-1' });
  const appendRecordingChunk = vi.fn().mockResolvedValue(undefined);
  const finalizeRecordingFile = vi.fn().mockResolvedValue({ filename: 'message.webm' });
  const abandonRecordingFile = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    FakeMediaRecorder.instances = [];
    vi.useFakeTimers();
    vi.stubGlobal('MediaStream', FakeMediaStream);
    vi.stubGlobal('MediaRecorder', FakeMediaRecorder);
    vi.stubGlobal('window', {
      setInterval,
      clearInterval,
      booth: {
        startRecordingFile,
        appendRecordingChunk,
        finalizeRecordingFile,
        abandonRecordingFile
      }
    });
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('does not stop an active recording when callback props change', async () => {
    const videoStream = new FakeMediaStream([
      { kind: 'video', readyState: 'live' }
    ]) as unknown as MediaStream;
    const audioStream = new FakeMediaStream([
      { kind: 'audio', readyState: 'live' }
    ]) as unknown as MediaStream;
    const firstStopRequested = vi.fn();
    const nextStopRequested = vi.fn();
    let controller: RecorderController | null = null;
    let renderer: ReactTestRenderer;

    await act(async () => {
      renderer = create(
        <RecorderHarness
          videoStream={videoStream}
          audioStream={audioStream}
          onStopRequested={firstStopRequested}
          expose={(nextController) => {
            controller = nextController;
          }}
        />
      );
    });

    let started = false;
    await act(async () => {
      started = await controller!.start();
    });

    expect(started).toBe(true);
    expect(FakeMediaRecorder.instances[0]?.state).toBe('recording');

    await act(async () => {
      renderer.update(
        <RecorderHarness
          videoStream={videoStream}
          audioStream={audioStream}
          onStopRequested={nextStopRequested}
          expose={(nextController) => {
            controller = nextController;
          }}
        />
      );
    });

    expect(FakeMediaRecorder.instances[0]?.state).toBe('recording');
    expect(FakeMediaRecorder.instances[0]?.stopCalls).toBe(0);
    expect(firstStopRequested).not.toHaveBeenCalled();
    expect(nextStopRequested).not.toHaveBeenCalled();

    await act(async () => {
      renderer.unmount();
    });

    expect(FakeMediaRecorder.instances[0]?.stopCalls).toBe(1);
  });
});
