import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AUDIO_BITS_PER_SECOND,
  RECORDER_TIMESLICE_MS,
  VIDEO_BITS_PER_SECOND,
  selectSupportedMimeType
} from '../../shared/recording';
import type { RecordingPayload } from '../../shared/types';

export type StopReason = 'manual' | 'maximum-duration' | 'track-ended' | 'organiser-exit';

interface RecordingSession {
  chunks: BlobPart[];
  mimeType: string;
  startedAtMs: number;
  stopping: boolean;
}

interface UseRecorderOptions {
  videoStream: MediaStream | null;
  audioStream: MediaStream | null;
  maximumDurationSeconds: number;
  onStopRequested: (reason: StopReason) => void;
  onError: (message: string) => void;
  onSaveError: (message: string) => void;
}

interface RecorderState {
  isRecording: boolean;
  remainingSeconds: number;
}

export interface RecorderController extends RecorderState {
  start: () => boolean;
  stop: (reason?: StopReason) => void;
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function useRecorder({
  videoStream,
  audioStream,
  maximumDurationSeconds,
  onStopRequested,
  onError,
  onSaveError
}: UseRecorderOptions): RecorderController {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const sessionRef = useRef<RecordingSession | null>(null);
  const retainedFailedRecordingsRef = useRef<RecordingPayload[]>([]);
  const timerRef = useRef<number | null>(null);
  const [state, setState] = useState<RecorderState>({
    isRecording: false,
    remainingSeconds: maximumDurationSeconds
  });

  const clearTimer = useCallback((): void => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const handOffRecording = useCallback(
    (session: RecordingSession, mimeType: string): void => {
      const durationMs = Math.max(0, Date.now() - session.startedAtMs);
      const blob = new Blob(session.chunks, { type: mimeType });

      void (async () => {
        let payload: RecordingPayload | null = null;

        try {
          const data = await blob.arrayBuffer();
          payload = {
            data,
            mimeType,
            startedAt: new Date(session.startedAtMs).toISOString(),
            durationMs
          };
          const result = await window.booth.saveRecording(payload);

          if (!result.accepted) {
            retainedFailedRecordingsRef.current.push(payload);
            onSaveError(result.error ?? 'The recording could not be accepted for saving.');
            return;
          }

          session.chunks.length = 0;
        } catch (saveError) {
          if (payload) {
            retainedFailedRecordingsRef.current.push(payload);
          }
          onSaveError(`The recording could not be handed to the save queue: ${describeError(saveError)}`);
        }
      })();
    },
    [onSaveError]
  );

  const stop = useCallback(
    (reason: StopReason = 'manual'): void => {
      const recorder = recorderRef.current;
      const session = sessionRef.current;

      if (!recorder || !session || session.stopping) {
        return;
      }

      session.stopping = true;
      clearTimer();
      setState((current) => ({ ...current, isRecording: false }));
      onStopRequested(reason);

      try {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      } catch (stopError) {
        recorderRef.current = null;
        sessionRef.current = null;
        handOffRecording(session, recorder.mimeType || session.mimeType);
        onError(`The recording could not be stopped cleanly: ${describeError(stopError)}`);
      }
    },
    [clearTimer, handOffRecording, onError, onStopRequested]
  );

  const start = useCallback((): boolean => {
    if (recorderRef.current?.state === 'recording') {
      return false;
    }

    const videoTrack = videoStream?.getVideoTracks()[0];
    const audioTrack = audioStream?.getAudioTracks()[0];

    if (!videoTrack || !audioTrack || videoTrack.readyState !== 'live' || audioTrack.readyState !== 'live') {
      onError('The selected camera and microphone are not ready for recording.');
      return false;
    }

    const mimeType = selectSupportedMimeType((candidate) => MediaRecorder.isTypeSupported(candidate));

    if (!mimeType) {
      onError('This Electron build does not support a WebM video and audio recording format.');
      return false;
    }

    const recordingStream = new MediaStream([videoTrack, audioTrack]);
    const session: RecordingSession = {
      chunks: [],
      mimeType,
      startedAtMs: Date.now(),
      stopping: false
    };

    try {
      const recorder = new MediaRecorder(recordingStream, {
        mimeType,
        videoBitsPerSecond: VIDEO_BITS_PER_SECOND,
        audioBitsPerSecond: AUDIO_BITS_PER_SECOND
      });

      recorder.ondataavailable = (event: BlobEvent): void => {
        if (event.data.size > 0) {
          session.chunks.push(event.data);
        }
      };

      recorder.onerror = (event: Event): void => {
        session.stopping = true;
        clearTimer();
        setState((current) => ({ ...current, isRecording: false }));
        onError(`The media recorder failed: ${event.type}`);

        if (recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch (stopError) {
            recorderRef.current = null;
            sessionRef.current = null;
            handOffRecording(session, recorder.mimeType || session.mimeType);
            onError(`The failed recorder could not be stopped: ${describeError(stopError)}`);
          }
        }
      };

      recorder.onstop = (): void => {
        if (!session.stopping) {
          session.stopping = true;
          clearTimer();
          setState((current) => ({ ...current, isRecording: false }));
          onStopRequested('track-ended');
        }

        if (recorderRef.current === recorder) {
          recorderRef.current = null;
          sessionRef.current = null;
        }

        handOffRecording(session, recorder.mimeType || session.mimeType);
      };

      recorder.start(RECORDER_TIMESLICE_MS);
      recorderRef.current = recorder;
      sessionRef.current = session;
      setState({ isRecording: true, remainingSeconds: maximumDurationSeconds });

      const startedAt = session.startedAtMs;
      timerRef.current = window.setInterval(() => {
        const elapsedMs = Date.now() - startedAt;
        const remainingMs = maximumDurationSeconds * 1_000 - elapsedMs;
        const remainingSeconds = Math.max(0, Math.ceil(remainingMs / 1_000));
        setState((current) => ({ ...current, remainingSeconds }));

        if (remainingMs <= 0) {
          stop('maximum-duration');
        }
      }, 250);

      return true;
    } catch (startError) {
      recordingStream.getTracks().forEach((track) => track.stop());
      onError(`The media recorder could not start: ${describeError(startError)}`);
      return false;
    }
  }, [
    audioStream,
    clearTimer,
    handOffRecording,
    maximumDurationSeconds,
    onError,
    onStopRequested,
    stop,
    videoStream
  ]);

  useEffect(() => {
    return () => {
      clearTimer();
      const recorder = recorderRef.current;

      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // The renderer is closing; there is no guest-facing recovery path at this point.
        }
      }
    };
  }, [clearTimer]);

  return { ...state, start, stop };
}
