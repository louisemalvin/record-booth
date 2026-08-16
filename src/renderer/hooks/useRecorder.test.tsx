import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RecorderController, RecorderTrackKind, StopReason } from './useRecorder';
import { useRecorder } from './useRecorder';

class FakeTrack {
  private readonly endedListeners = new Set<() => void>();

  constructor(
    readonly kind: 'audio' | 'video',
    public readyState: MediaStreamTrackState = 'live'
  ) {}

  addEventListener(type: string, listener: () => void): void {
    if (type === 'ended') {
      this.endedListeners.add(listener);
    }
  }

  removeEventListener(type: string, listener: () => void): void {
    if (type === 'ended') {
      this.endedListeners.delete(listener);
    }
  }

  end(): void {
    this.readyState = 'ended';
    this.endedListeners.forEach((listener) => listener());
  }
}

class FakeMediaStream {
  constructor(private readonly tracks: FakeTrack[] = []) {}

  getTracks(): FakeTrack[] {
    return this.tracks;
  }

  getVideoTracks(): FakeTrack[] {
    return this.tracks.filter((track) => track.kind === 'video');
  }

  getAudioTracks(): FakeTrack[] {
    return this.tracks.filter((track) => track.kind === 'audio');
  }
}

class FakeMediaRecorder {
  static instances: FakeMediaRecorder[] = [];
  static events: string[] = [];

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
    FakeMediaRecorder.events.push('media-recorder-start');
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

  emitData(data: Blob): void {
    this.ondataavailable?.({ data } as BlobEvent);
  }

  emitError(error = new Error('encoder failed')): void {
    this.onerror?.({ type: 'error', error } as ErrorEvent);
  }
}

interface HarnessProps {
  maximumDurationSeconds?: number;
  onStopRequested: (reason: StopReason) => void;
  onTrackInterrupted?: (kind: RecorderTrackKind) => void;
  onError?: (message: string) => void;
  onFinalizationError?: (message: string) => void;
  videoStream: MediaStream;
  rawAudioStream: MediaStream;
  audioStream: MediaStream;
  expose: (controller: RecorderController) => void;
}

function RecorderHarness({
  maximumDurationSeconds = 120,
  onStopRequested,
  onTrackInterrupted = vi.fn(),
  onError = vi.fn(),
  onFinalizationError = vi.fn(),
  videoStream,
  rawAudioStream,
  audioStream,
  expose
}: HarnessProps): null {
  expose(
    useRecorder({
      videoStream,
      rawAudioStream,
      audioStream,
      maximumDurationSeconds,
      onStopRequested,
      onTrackInterrupted,
      onError,
      onFinalizationError
    })
  );

  return null;
}

function deferred<T>(): {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
} {
  let resolvePromise!: (value: T) => void;
  let rejectPromise!: (error: unknown) => void;
  const promise = new Promise<T>((resolve, reject) => {
    resolvePromise = resolve;
    rejectPromise = reject;
  });

  return { promise, resolve: resolvePromise, reject: rejectPromise };
}

async function flushPromises(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

describe('useRecorder lifecycle', () => {
  let startRecordingFile: ReturnType<typeof vi.fn>;
  let appendRecordingChunk: ReturnType<typeof vi.fn>;
  let finalizeRecordingFile: ReturnType<typeof vi.fn>;
  let abandonRecordingFile: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    FakeMediaRecorder.instances = [];
    FakeMediaRecorder.events = [];
    startRecordingFile = vi.fn().mockResolvedValue({ sessionId: 'session-1' });
    appendRecordingChunk = vi.fn().mockResolvedValue(undefined);
    finalizeRecordingFile = vi.fn().mockResolvedValue({ filename: 'message.webm' });
    abandonRecordingFile = vi.fn().mockResolvedValue(undefined);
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

  function streams(videoTrack: FakeTrack = new FakeTrack('video')): {
    videoStream: MediaStream;
    rawAudioStream: MediaStream;
    audioStream: MediaStream;
  } {
    return {
      videoStream: new FakeMediaStream([videoTrack]) as unknown as MediaStream,
      rawAudioStream: new FakeMediaStream([new FakeTrack('audio')]) as unknown as MediaStream,
      audioStream: new FakeMediaStream([new FakeTrack('audio')]) as unknown as MediaStream
    };
  }

  async function renderRecorder(
    props: Omit<HarnessProps, 'expose'>
  ): Promise<{ controller: RecorderController; renderer: ReactTestRenderer }> {
    const controller = {} as RecorderController;
    let renderer!: ReactTestRenderer;

    await act(async () => {
      renderer = create(
        <RecorderHarness
          {...props}
          expose={(nextController) => {
            Object.assign(controller, nextController);
          }}
        />
      );
    });

    return { controller, renderer };
  }

  it('opens the main-process session before starting MediaRecorder', async () => {
    const eventOrder: string[] = [];
    startRecordingFile.mockImplementation(async () => {
      eventOrder.push('file-session-open');
      return { sessionId: 'session-1' };
    });
    FakeMediaRecorder.events = eventOrder;
    const { controller, renderer } = await renderRecorder({
      ...streams(),
      onStopRequested: vi.fn()
    });

    await act(async () => {
      expect(await controller.start()).toBe(true);
    });

    expect(eventOrder).toEqual(['file-session-open', 'media-recorder-start']);
    await act(async () => renderer.unmount());
  });

  it('converts and appends non-empty chunks once and in sequence without a final Blob', async () => {
    const { controller, renderer } = await renderRecorder({
      ...streams(),
      onStopRequested: vi.fn()
    });

    await act(async () => {
      await controller.start();
    });
    const recorder = FakeMediaRecorder.instances[0]!;
    await act(async () => {
      recorder.emitData(new Blob([Uint8Array.from([1, 2])]));
      recorder.emitData(new Blob());
      recorder.emitData(new Blob([Uint8Array.from([3, 4])]));
      await flushPromises();
    });

    expect(appendRecordingChunk).toHaveBeenCalledTimes(2);
    expect(appendRecordingChunk.mock.calls.map((call) => call[1])).toEqual([0, 1]);
    expect(
      appendRecordingChunk.mock.calls.map((call) => Array.from(new Uint8Array(call[2] as ArrayBuffer)))
    ).toEqual([
      [1, 2],
      [3, 4]
    ]);
    expect(finalizeRecordingFile).not.toHaveBeenCalled();
    await act(async () => renderer.unmount());
  });

  it('waits for the final data conversion and append before finalization', async () => {
    const { controller, renderer } = await renderRecorder({
      ...streams(),
      onStopRequested: vi.fn()
    });
    await act(async () => {
      await controller.start();
    });
    const recorder = FakeMediaRecorder.instances[0]!;
    const conversion = deferred<ArrayBuffer>();
    const finalChunk = new Blob([Uint8Array.from([5, 6])]);
    vi.spyOn(finalChunk, 'arrayBuffer').mockReturnValue(conversion.promise);

    await act(async () => {
      recorder.emitData(finalChunk);
      controller.stop('manual');
      await flushPromises();
    });

    expect(finalizeRecordingFile).not.toHaveBeenCalled();
    conversion.resolve(Uint8Array.from([5, 6]).buffer);
    await act(async () => flushPromises());

    expect(appendRecordingChunk).toHaveBeenCalledWith('session-1', 0, expect.any(ArrayBuffer));
    expect(finalizeRecordingFile).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it('manual Finish transitions immediately and completes exactly once', async () => {
    const onStopRequested = vi.fn();
    const { controller, renderer } = await renderRecorder({
      ...streams(),
      onStopRequested
    });
    await act(async () => {
      await controller.start();
    });

    await act(async () => controller.stop('manual'));

    expect(controller.isRecording).toBe(false);
    expect(controller.finalizationState).toBe('succeeded');
    expect(onStopRequested).toHaveBeenCalledWith('manual');
    expect(FakeMediaRecorder.instances[0]?.stopCalls).toBe(1);
    expect(finalizeRecordingFile).toHaveBeenCalledTimes(1);

    await act(async () => {
      controller.stop('manual');
      await flushPromises();
    });
    expect(FakeMediaRecorder.instances[0]?.stopCalls).toBe(1);
    expect(finalizeRecordingFile).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it('maximum duration uses the latest stop callback and completes once', async () => {
    const firstStopRequested = vi.fn();
    const nextStopRequested = vi.fn();
    const initial = streams();
    const { controller, renderer } = await renderRecorder({
      ...initial,
      maximumDurationSeconds: 1,
      onStopRequested: firstStopRequested
    });
    await act(async () => {
      await controller.start();
    });

    await act(async () => {
      renderer.update(
        <RecorderHarness
          {...initial}
          maximumDurationSeconds={1}
          onStopRequested={nextStopRequested}
          expose={(nextController) => Object.assign(controller, nextController)}
        />
      );
    });
    await act(async () => {
      vi.advanceTimersByTime(1_000);
      await flushPromises();
    });

    expect(firstStopRequested).not.toHaveBeenCalled();
    expect(nextStopRequested).toHaveBeenCalledWith('maximum-duration');
    expect(controller.isRecording).toBe(false);
    expect(finalizeRecordingFile).toHaveBeenCalledTimes(1);
    expect(FakeMediaRecorder.instances[0]?.stopCalls).toBe(1);
    await act(async () => renderer.unmount());
  });

  it('keeps an active recorder alive across callback identity changes', async () => {
    const initial = streams();
    const firstStopRequested = vi.fn();
    const nextStopRequested = vi.fn();
    const { controller, renderer } = await renderRecorder({
      ...initial,
      onStopRequested: firstStopRequested
    });
    await act(async () => {
      await controller.start();
    });

    await act(async () => {
      renderer.update(
        <RecorderHarness
          {...initial}
          onStopRequested={nextStopRequested}
          expose={(nextController) => Object.assign(controller, nextController)}
        />
      );
    });

    expect(FakeMediaRecorder.instances[0]?.state).toBe('recording');
    expect(FakeMediaRecorder.instances[0]?.stopCalls).toBe(0);
    expect(firstStopRequested).not.toHaveBeenCalled();
    expect(nextStopRequested).not.toHaveBeenCalled();
    await act(async () => renderer.unmount());
    expect(FakeMediaRecorder.instances[0]?.stopCalls).toBe(1);
  });

  it('abandons the zero-byte session when a selected source ends while opening', async () => {
    const startDeferred = deferred<{ sessionId: string }>();
    startRecordingFile.mockReturnValue(startDeferred.promise);
    const sourceTrack = new FakeTrack('video');
    const onTrackInterrupted = vi.fn();
    const initial = streams(sourceTrack);
    const { controller, renderer } = await renderRecorder({
      ...initial,
      onStopRequested: vi.fn(),
      onTrackInterrupted
    });
    let startResult: boolean | undefined;

    const startPromise = act(async () => {
      startResult = await controller.start();
    });
    sourceTrack.readyState = 'ended';
    startDeferred.resolve({ sessionId: 'session-1' });
    await startPromise;

    expect(startResult).toBe(false);
    expect(FakeMediaRecorder.instances).toHaveLength(0);
    expect(abandonRecordingFile).toHaveBeenCalledTimes(1);
    expect(onTrackInterrupted).toHaveBeenCalledWith('video');
    await act(async () => renderer.unmount());
  });

  it('finalizes an interrupted recording as incomplete', async () => {
    const onStopRequested = vi.fn();
    const { controller, renderer } = await renderRecorder({
      ...streams(),
      onStopRequested
    });
    await act(async () => {
      await controller.start();
    });
    const recorder = FakeMediaRecorder.instances[0]!;
    await act(async () => {
      recorder.emitData(new Blob([Uint8Array.from([8])]));
      await flushPromises();
      controller.stop('track-ended');
      await flushPromises();
    });

    expect(onStopRequested).toHaveBeenCalledWith('track-ended');
    expect(finalizeRecordingFile).toHaveBeenCalledWith(
      expect.objectContaining({ completion: 'incomplete' })
    );
    expect(finalizeRecordingFile).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it.each([
    ['selected camera', 'video'] as const,
    ['raw selected microphone', 'raw-audio'] as const,
    ['processed microphone', 'processed-audio'] as const
  ])('stops and finalizes incomplete when the %s track ends', async (_label, trackRole) => {
    const videoTrack = new FakeTrack('video');
    const rawAudioTrack = new FakeTrack('audio');
    const processedAudioTrack = new FakeTrack('audio');
    const onStopRequested = vi.fn();
    const onTrackInterrupted = vi.fn();
    const { controller, renderer } = await renderRecorder({
      videoStream: new FakeMediaStream([videoTrack]) as unknown as MediaStream,
      rawAudioStream: new FakeMediaStream([rawAudioTrack]) as unknown as MediaStream,
      audioStream: new FakeMediaStream([processedAudioTrack]) as unknown as MediaStream,
      onStopRequested,
      onTrackInterrupted
    });
    await act(async () => {
      await controller.start();
    });

    const interruptedTrack =
      trackRole === 'video'
        ? videoTrack
        : trackRole === 'raw-audio'
          ? rawAudioTrack
          : processedAudioTrack;
    await act(async () => {
      interruptedTrack.end();
      interruptedTrack.end();
      await flushPromises();
    });

    expect(FakeMediaRecorder.instances[0]?.stopCalls).toBe(1);
    expect(onTrackInterrupted).toHaveBeenCalledTimes(1);
    expect(onTrackInterrupted).toHaveBeenCalledWith(trackRole === 'video' ? 'video' : 'audio');
    expect(onStopRequested).toHaveBeenCalledTimes(1);
    expect(onStopRequested).toHaveBeenCalledWith('track-ended');
    expect(finalizeRecordingFile).toHaveBeenCalledTimes(1);
    expect(finalizeRecordingFile).toHaveBeenCalledWith(
      expect.objectContaining({ completion: 'incomplete' })
    );
    await act(async () => renderer.unmount());
  });

  it('stops once and reports Out of service after an append failure', async () => {
    const appendError = new Error('ENOSPC: no space left on device');
    appendRecordingChunk.mockRejectedValue(appendError);
    const onError = vi.fn();
    const { controller, renderer } = await renderRecorder({
      ...streams(),
      onStopRequested: vi.fn(),
      onError
    });
    await act(async () => {
      await controller.start();
    });

    await act(async () => {
      FakeMediaRecorder.instances[0]!.emitData(new Blob([Uint8Array.from([1])]));
      await flushPromises();
    });

    expect(FakeMediaRecorder.instances[0]?.stopCalls).toBe(1);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(abandonRecordingFile).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it('stops once and reports Out of service after a recorder failure', async () => {
    const onError = vi.fn();
    const { controller, renderer } = await renderRecorder({
      ...streams(),
      onStopRequested: vi.fn(),
      onError
    });
    await act(async () => {
      await controller.start();
    });

    await act(async () => {
      FakeMediaRecorder.instances[0]!.emitError();
      await flushPromises();
    });

    expect(FakeMediaRecorder.instances[0]?.stopCalls).toBe(1);
    expect(onError).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it('reports a finalization failure once and abandons the session', async () => {
    const finalizeError = new Error('EIO: I/O error');
    finalizeRecordingFile.mockRejectedValue(finalizeError);
    const onFinalizationError = vi.fn();
    const { controller, renderer } = await renderRecorder({
      ...streams(),
      onStopRequested: vi.fn(),
      onFinalizationError
    });
    await act(async () => {
      await controller.start();
    });
    await act(async () => controller.stop('manual'));

    expect(controller.finalizationState).toBe('failed');
    expect(onFinalizationError).toHaveBeenCalledTimes(1);
    expect(abandonRecordingFile).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });
});
