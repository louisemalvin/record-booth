import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AUDIO_BITS_PER_SECOND,
  RECORDER_TIMESLICE_MS,
  VIDEO_BITS_PER_SECOND,
  selectSupportedMimeType
} from '../../shared/recording';
import type { RecordingCompletionKind } from '../../shared/types';

export type StopReason = 'manual' | 'maximum-duration' | 'track-ended';
export type FinalizationState = 'idle' | 'pending' | 'succeeded' | 'failed';
export type RecorderTrackKind = 'video' | 'audio';

interface RecordingSession {
  sessionId: string;
  startedAtMs: number;
  nextSequence: number;
  appendChain: Promise<void>;
  appendError: unknown | null;
  stopping: boolean;
  finalizationStarted: boolean;
  failureReported: boolean;
  completion: RecordingCompletionKind;
  detachTrackListeners: () => void;
}

interface UseRecorderOptions {
  videoStream: MediaStream | null;
  rawAudioStream: MediaStream | null;
  audioStream: MediaStream | null;
  maximumDurationSeconds: number;
  onStopRequested: (reason: StopReason) => void;
  onTrackInterrupted: (kind: RecorderTrackKind) => void;
  onError: (message: string) => void;
  onFinalizationError: (message: string) => void;
}

interface RecorderState {
  isRecording: boolean;
  remainingSeconds: number;
  finalizationState: FinalizationState;
}

export interface RecorderController extends RecorderState {
  start: () => Promise<boolean>;
  stop: (reason?: StopReason) => void;
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isInterruptedStop(reason: StopReason): boolean {
  return reason === 'track-ended';
}

function getTrack(stream: MediaStream | null, kind: RecorderTrackKind): MediaStreamTrack | null {
  return stream?.getTracks().find((track) => track.kind === kind) ?? null;
}

function isLiveTrack(
  track: MediaStreamTrack | null,
  kind: RecorderTrackKind
): track is MediaStreamTrack {
  return track?.kind === kind && track.readyState === 'live';
}

export function useRecorder({
  videoStream,
  rawAudioStream,
  audioStream,
  maximumDurationSeconds,
  onStopRequested,
  onTrackInterrupted,
  onError,
  onFinalizationError
}: UseRecorderOptions): RecorderController {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const sessionRef = useRef<RecordingSession | null>(null);
  const startingRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const videoStreamRef = useRef(videoStream);
  const rawAudioStreamRef = useRef(rawAudioStream);
  const audioStreamRef = useRef(audioStream);
  const onStopRequestedRef = useRef(onStopRequested);
  const onTrackInterruptedRef = useRef(onTrackInterrupted);
  const onErrorRef = useRef(onError);
  const onFinalizationErrorRef = useRef(onFinalizationError);
  const [state, setState] = useState<RecorderState>({
    isRecording: false,
    remainingSeconds: maximumDurationSeconds,
    finalizationState: 'idle'
  });

  useEffect(() => {
    videoStreamRef.current = videoStream;
    rawAudioStreamRef.current = rawAudioStream;
    audioStreamRef.current = audioStream;
    onStopRequestedRef.current = onStopRequested;
    onTrackInterruptedRef.current = onTrackInterrupted;
    onErrorRef.current = onError;
    onFinalizationErrorRef.current = onFinalizationError;
  }, [audioStream, onError, onFinalizationError, onStopRequested, onTrackInterrupted, rawAudioStream, videoStream]);

  const clearTimer = useCallback((): void => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const finalizeSession = useCallback((session: RecordingSession): void => {
    if (session.finalizationStarted) {
      return;
    }

    session.finalizationStarted = true;
    session.detachTrackListeners();
    setState((current) => ({ ...current, finalizationState: 'pending' }));

    void (async () => {
      try {
        await session.appendChain;

        if (session.appendError) {
          throw session.appendError;
        }

        await window.booth.finalizeRecordingFile({
          sessionId: session.sessionId,
          durationMs: Math.max(0, Date.now() - session.startedAtMs),
          completion: session.completion
        });

        setState((current) => ({ ...current, finalizationState: 'succeeded' }));
      } catch (finalizeError) {
        const message = `Recording failed: ${describeError(finalizeError)}`;
        console.error('Recording finalization failed.', finalizeError);
        setState((current) => ({ ...current, finalizationState: 'failed' }));

        try {
          await window.booth.abandonRecordingFile(session.sessionId);
        } catch (abandonError) {
          console.error(
            `Could not abandon recording session ${session.sessionId}: ${describeError(abandonError)}`,
            abandonError
          );
        }

        if (!session.failureReported) {
          session.failureReported = true;
          onFinalizationErrorRef.current(message);
        }
      } finally {
        if (sessionRef.current === session) {
          sessionRef.current = null;
        }
      }
    })();
  }, []);

  const markStopping = useCallback(
    (session: RecordingSession, reason: StopReason): boolean => {
      if (session.stopping) {
        return false;
      }

      session.stopping = true;
      session.completion = isInterruptedStop(reason) ? 'incomplete' : 'complete';
      clearTimer();
      setState((current) => ({
        ...current,
        isRecording: false,
        finalizationState: 'pending'
      }));
      onStopRequestedRef.current(reason);
      return true;
    },
    [clearTimer]
  );

  const completeStop = useCallback(
    (recorder: MediaRecorder, session: RecordingSession): void => {
      if (recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch (stopError) {
          console.error('MediaRecorder stop failed.', stopError);
          recorderRef.current = null;

          if (!session.failureReported) {
            session.failureReported = true;
            onErrorRef.current(`Recording failed: ${describeError(stopError)}`);
          }

          finalizeSession(session);
        }
      } else {
        recorderRef.current = null;
        finalizeSession(session);
      }
    },
    [finalizeSession]
  );

  const stop = useCallback(
    (reason: StopReason = 'manual'): void => {
      const recorder = recorderRef.current;
      const session = sessionRef.current;

      if (!recorder || !session || !markStopping(session, reason)) {
        return;
      }

      completeStop(recorder, session);
    },
    [completeStop, markStopping]
  );

  const failAndStop = useCallback(
    (
      recorder: MediaRecorder,
      session: RecordingSession,
      failure: unknown,
      reason: StopReason = 'track-ended'
    ): void => {
      if (!session.failureReported) {
        session.failureReported = true;
        const message = `Recording failed: ${describeError(failure)}`;
        console.error('Recorder failure.', failure);
        onErrorRef.current(message);
      }

      if (markStopping(session, reason)) {
        completeStop(recorder, session);
      }
    },
    [completeStop, markStopping]
  );

  const reportAppendFailure = useCallback(
    (recorder: MediaRecorder, session: RecordingSession, appendError: unknown): void => {
      session.appendError ??= appendError;
      failAndStop(recorder, session, appendError);
    },
    [failAndStop]
  );

  const start = useCallback(async (): Promise<boolean> => {
    if (startingRef.current || recorderRef.current || sessionRef.current) {
      return false;
    }

    const initialVideoTrack = getTrack(videoStreamRef.current, 'video');
    const initialRawAudioTrack = getTrack(rawAudioStreamRef.current, 'audio');
    const initialProcessedAudioTrack = getTrack(audioStreamRef.current, 'audio');

    if (
      !isLiveTrack(initialVideoTrack, 'video') ||
      !isLiveTrack(initialRawAudioTrack, 'audio') ||
      !isLiveTrack(initialProcessedAudioTrack, 'audio')
    ) {
      const message = 'Recording failed: the selected camera and microphone are not ready.';
      console.error(message);
      onErrorRef.current(message);
      return false;
    }

    const mimeType = selectSupportedMimeType((candidate) => MediaRecorder.isTypeSupported(candidate));

    if (!mimeType) {
      const message = 'Recording failed: this Electron build does not support WebM recording.';
      console.error(message);
      onErrorRef.current(message);
      return false;
    }

    startingRef.current = true;
    const startedAtMs = Date.now();
    let startedSessionId: string | null = null;
    let startedSession: RecordingSession | null = null;
    let abandoned = false;

    const abandonStartedSession = async (): Promise<void> => {
      if (!startedSessionId || abandoned) {
        return;
      }

      abandoned = true;
      await window.booth.abandonRecordingFile(startedSessionId);
    };

    try {
      const started = await window.booth.startRecordingFile({
        mimeType,
        startedAt: new Date(startedAtMs).toISOString()
      });
      startedSessionId = started.sessionId;

      const currentVideoTrack = getTrack(videoStreamRef.current, 'video');
      const currentRawAudioTrack = getTrack(rawAudioStreamRef.current, 'audio');
      const currentProcessedAudioTrack = getTrack(audioStreamRef.current, 'audio');

      if (!isLiveTrack(currentVideoTrack, 'video')) {
        onTrackInterruptedRef.current('video');
        onStopRequestedRef.current('track-ended');
        await abandonStartedSession();
        return false;
      }

      if (!isLiveTrack(currentRawAudioTrack, 'audio') || !isLiveTrack(currentProcessedAudioTrack, 'audio')) {
        onTrackInterruptedRef.current('audio');
        onStopRequestedRef.current('track-ended');
        await abandonStartedSession();
        return false;
      }

      const recordingStream = new MediaStream([currentVideoTrack, currentProcessedAudioTrack]);
      const recorder = new MediaRecorder(recordingStream, {
        mimeType,
        videoBitsPerSecond: VIDEO_BITS_PER_SECOND,
        audioBitsPerSecond: AUDIO_BITS_PER_SECOND
      });
      const session: RecordingSession = {
        sessionId: started.sessionId,
        startedAtMs,
        nextSequence: 0,
        appendChain: Promise.resolve(),
        appendError: null,
        stopping: false,
        finalizationStarted: false,
        failureReported: false,
        completion: 'complete',
        detachTrackListeners: () => undefined
      };

      const handleTrackEnded = (kind: RecorderTrackKind): void => {
        if (session.stopping) {
          return;
        }

        onTrackInterruptedRef.current(kind);
        stop('track-ended');
      };
      const handleVideoTrackEnded = (): void => handleTrackEnded('video');
      const handleAudioTrackEnded = (): void => handleTrackEnded('audio');

      currentVideoTrack.addEventListener('ended', handleVideoTrackEnded);
      currentRawAudioTrack.addEventListener('ended', handleAudioTrackEnded);
      currentProcessedAudioTrack.addEventListener('ended', handleAudioTrackEnded);
      session.detachTrackListeners = () => {
        currentVideoTrack.removeEventListener('ended', handleVideoTrackEnded);
        currentRawAudioTrack.removeEventListener('ended', handleAudioTrackEnded);
        currentProcessedAudioTrack.removeEventListener('ended', handleAudioTrackEnded);
      };

      startedSession = session;
      sessionRef.current = session;
      recorderRef.current = recorder;

      recorder.ondataavailable = (event: BlobEvent): void => {
        if (event.data.size === 0) {
          return;
        }

        const sequence = session.nextSequence;
        session.nextSequence += 1;
        session.appendChain = session.appendChain
          .then(async () => {
            if (session.appendError) {
              return;
            }

            if (!session.stopping && recorder.state === 'recording') {
              recorder.pause();
            }

            try {
              const data = await event.data.arrayBuffer();
              await window.booth.appendRecordingChunk(session.sessionId, sequence, data);
            } finally {
              if (!session.stopping && recorder.state === 'paused') {
                recorder.resume();
              }
            }
          })
          .catch((appendError: unknown) => {
            reportAppendFailure(recorder, session, appendError);
          });
      };

      recorder.onerror = (event: Event): void => {
        const recorderError =
          (event as ErrorEvent).error ?? new Error(`MediaRecorder ${event.type}`);
        failAndStop(recorder, session, recorderError);
      };

      recorder.onstop = (): void => {
        markStopping(session, 'track-ended');
        recorderRef.current = null;
        finalizeSession(session);
      };

      recorder.start(RECORDER_TIMESLICE_MS);
      setState({
        isRecording: true,
        remainingSeconds: maximumDurationSeconds,
        finalizationState: 'idle'
      });

      timerRef.current = window.setInterval(() => {
        const elapsedMs = Date.now() - startedAtMs;
        const remainingMs = maximumDurationSeconds * 1_000 - elapsedMs;
        const remainingSeconds = Math.max(0, Math.ceil(remainingMs / 1_000));
        setState((current) => ({ ...current, remainingSeconds }));

        if (remainingMs <= 0) {
          stop('maximum-duration');
        }
      }, 250);

      return true;
    } catch (startError) {
      startedSession?.detachTrackListeners();
      recorderRef.current = null;
      sessionRef.current = null;
      clearTimer();

      try {
        await abandonStartedSession();
      } catch (abandonError) {
        console.error(`Could not abandon failed start: ${describeError(abandonError)}`, abandonError);
      }

      const message = `Recording failed: could not start: ${describeError(startError)}`;
      console.error('Recording start failed.', startError);
      onErrorRef.current(message);
      return false;
    } finally {
      startingRef.current = false;
    }
  }, [
    clearTimer,
    failAndStop,
    finalizeSession,
    markStopping,
    maximumDurationSeconds,
    reportAppendFailure,
    stop
  ]);

  useEffect(() => {
    return () => {
      clearTimer();
      const recorder = recorderRef.current;
      const session = sessionRef.current;

      if (recorder && recorder.state !== 'inactive') {
        try {
          if (session) {
            session.stopping = true;
            session.completion = 'incomplete';
          }

          recorder.stop();
        } catch {
          // The renderer is closing; the main process keeps the partial for recovery.
        }
      }
    };
  }, [clearTimer]);

  return { ...state, start, stop };
}
