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

interface RecordingSession {
  sessionId: string;
  mimeType: string;
  startedAtMs: number;
  nextSequence: number;
  appendChain: Promise<void>;
  appendError: unknown | null;
  stopping: boolean;
  finalizationStarted: boolean;
  failureReported: boolean;
  completion: RecordingCompletionKind;
}

interface UseRecorderOptions {
  videoStream: MediaStream | null;
  audioStream: MediaStream | null;
  maximumDurationSeconds: number;
  onStopRequested: (reason: StopReason) => void;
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

export function useRecorder({
  videoStream,
  audioStream,
  maximumDurationSeconds,
  onStopRequested,
  onError,
  onFinalizationError
}: UseRecorderOptions): RecorderController {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const sessionRef = useRef<RecordingSession | null>(null);
  const startingRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const [state, setState] = useState<RecorderState>({
    isRecording: false,
    remainingSeconds: maximumDurationSeconds,
    finalizationState: 'idle'
  });

  const clearTimer = useCallback((): void => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const finalizeSession = useCallback(
    (session: RecordingSession): void => {
      if (session.finalizationStarted) {
        return;
      }

      session.finalizationStarted = true;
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
          setState((current) => ({ ...current, finalizationState: 'failed' }));

          try {
            await window.booth.abandonRecordingFile(session.sessionId);
          } catch (abandonError) {
            console.error(
              `Could not abandon recording session ${session.sessionId}: ${describeError(abandonError)}`
            );
          }

          if (!session.failureReported) {
            session.failureReported = true;
            onFinalizationError(message);
          }
        } finally {
          if (sessionRef.current === session) {
            sessionRef.current = null;
          }
        }
      })();
    },
    [onFinalizationError]
  );

  const stop = useCallback(
    (reason: StopReason = 'manual'): void => {
      const recorder = recorderRef.current;
      const session = sessionRef.current;

      if (!recorder || !session || session.stopping) {
        return;
      }

      session.stopping = true;
      session.completion = isInterruptedStop(reason) ? 'incomplete' : 'complete';
      clearTimer();
      setState((current) => ({
        ...current,
        isRecording: false,
        finalizationState: 'pending'
      }));
      onStopRequested(reason);

      try {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      } catch (stopError) {
        recorderRef.current = null;
        finalizeSession(session);
        onError(`Recording failed: ${describeError(stopError)}`);
      }
    },
    [clearTimer, finalizeSession, onError, onStopRequested]
  );

  const reportAppendFailure = useCallback(
    (recorder: MediaRecorder, session: RecordingSession, appendError: unknown): void => {
      session.appendError ??= appendError;

      if (!session.failureReported) {
        session.failureReported = true;
        onError(`Recording failed: ${describeError(appendError)}`);
      }

      if (session.stopping) {
        return;
      }

      session.stopping = true;
      session.completion = 'incomplete';
      clearTimer();
      setState((current) => ({
        ...current,
        isRecording: false,
        finalizationState: 'pending'
      }));
      onStopRequested('track-ended');

      if (recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch (stopError) {
          recorderRef.current = null;
          finalizeSession(session);
          onError(`Recording failed: ${describeError(stopError)}`);
        }
      } else {
        recorderRef.current = null;
        finalizeSession(session);
      }
    },
    [clearTimer, finalizeSession, onError, onStopRequested]
  );

  const start = useCallback(async (): Promise<boolean> => {
    if (startingRef.current || recorderRef.current || sessionRef.current) {
      return false;
    }

    const videoTrack = videoStream?.getVideoTracks()[0];
    const audioTrack = audioStream?.getAudioTracks()[0];

    if (
      !videoTrack ||
      !audioTrack ||
      videoTrack.readyState !== 'live' ||
      audioTrack.readyState !== 'live'
    ) {
      onError('Recording failed: the selected camera and microphone are not ready.');
      return false;
    }

    const mimeType = selectSupportedMimeType((candidate) => MediaRecorder.isTypeSupported(candidate));

    if (!mimeType) {
      onError('Recording failed: this Electron build does not support WebM recording.');
      return false;
    }

    startingRef.current = true;
    const startedAtMs = Date.now();
    let session: RecordingSession | null = null;
    let startedSessionId: string | null = null;

    try {
      const started = await window.booth.startRecordingFile({
        mimeType,
        startedAt: new Date(startedAtMs).toISOString()
      });
      startedSessionId = started.sessionId;
      const recordingStream = new MediaStream([videoTrack, audioTrack]);
      const recorder = new MediaRecorder(recordingStream, {
        mimeType,
        videoBitsPerSecond: VIDEO_BITS_PER_SECOND,
        audioBitsPerSecond: AUDIO_BITS_PER_SECOND
      });

      session = {
        sessionId: started.sessionId,
        mimeType,
        startedAtMs,
        nextSequence: 0,
        appendChain: Promise.resolve(),
        appendError: null,
        stopping: false,
        finalizationStarted: false,
        failureReported: false,
        completion: 'complete'
      };
      sessionRef.current = session;
      recorderRef.current = recorder;

      recorder.ondataavailable = (event: BlobEvent): void => {
        if (event.data.size === 0 || !session) {
          return;
        }

        const sequence = session.nextSequence;
        session.nextSequence += 1;
        const activeSession = session;
        session.appendChain = session.appendChain
          .then(async () => {
            if (activeSession.appendError) {
              return;
            }

            if (recorder.state === 'recording') {
              recorder.pause();
            }

            try {
              const data = await event.data.arrayBuffer();
              await window.booth.appendRecordingChunk(activeSession.sessionId, sequence, data);
            } finally {
              if (!activeSession.stopping && recorder.state === 'paused') {
                recorder.resume();
              }
            }
          })
          .catch((appendError: unknown) => {
            reportAppendFailure(recorder, activeSession, appendError);
          });
      };

      recorder.onerror = (event: Event): void => {
        const recorderError = new Error(`MediaRecorder ${event.type}`);

        if (!session || session.failureReported) {
          return;
        }

        session.failureReported = true;
        onError(`Recording failed: ${recorderError.message}`);

        if (!session.stopping) {
          session.stopping = true;
          session.completion = 'incomplete';
          clearTimer();
          setState((current) => ({
            ...current,
            isRecording: false,
            finalizationState: 'pending'
          }));
          onStopRequested('track-ended');
        }

        if (recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch (stopError) {
            recorderRef.current = null;
            finalizeSession(session);
            onError(`Recording failed: ${describeError(stopError)}`);
          }
        } else {
          recorderRef.current = null;
          finalizeSession(session);
        }
      };

      recorder.onstop = (): void => {
        if (!session) {
          return;
        }

        if (!session.stopping) {
          session.stopping = true;
          session.completion = 'incomplete';
          clearTimer();
          setState((current) => ({
            ...current,
            isRecording: false,
            finalizationState: 'pending'
          }));
          onStopRequested('track-ended');
        }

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
      recorderRef.current = null;
      clearTimer();

      if (session || startedSessionId) {
        sessionRef.current = null;
        try {
          await window.booth.abandonRecordingFile(session?.sessionId ?? startedSessionId ?? '');
        } catch (abandonError) {
          console.error(`Could not abandon failed start: ${describeError(abandonError)}`);
        }
      }

      onError(`Recording failed: could not start: ${describeError(startError)}`);
      return false;
    } finally {
      startingRef.current = false;
    }
  }, [
    audioStream,
    clearTimer,
    finalizeSession,
    maximumDurationSeconds,
    onError,
    onStopRequested,
    reportAppendFailure,
    stop,
    videoStream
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
