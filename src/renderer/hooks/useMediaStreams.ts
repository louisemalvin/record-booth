import { useCallback, useEffect, useState } from 'react';
import { isReservedAudioDeviceId } from '../../shared/settings';
import {
  createAudioTrackConstraints,
  createPreferredVideoTrackConstraints,
  createVideoTrackConstraints,
  requestMediaStreamWithTimeout
} from '../media-stream';

export interface AudioProcessingSettings {
  echoCancellation: boolean;
  noiseSuppression: boolean;
  autoGainControl: boolean;
}

export interface VideoTrackDetails {
  width?: number;
  height?: number;
  frameRate?: number;
}

interface MediaStreamsState {
  videoStream: MediaStream | null;
  audioStream: MediaStream | null;
  videoDetails: VideoTrackDetails | null;
  isLoading: boolean;
  error: string | null;
  restart: (kind: MediaTrackKind) => void;
}

interface VideoStreamState {
  stream: MediaStream | null;
  details: VideoTrackDetails | null;
  isLoading: boolean;
  error: string | null;
}

interface AudioStreamState {
  stream: MediaStream | null;
  isLoading: boolean;
  error: string | null;
}

export type MediaTrackKind = 'video' | 'audio';

interface UseMediaStreamsOptions extends AudioProcessingSettings {
  enabled: boolean;
  videoDeviceId: string;
  audioDeviceId: string;
  onTrackEnded: (kind: MediaTrackKind) => void;
}

const EMPTY_VIDEO_STATE: VideoStreamState = {
  stream: null,
  details: null,
  isLoading: false,
  error: null
};

const EMPTY_AUDIO_STATE: AudioStreamState = {
  stream: null,
  isLoading: false,
  error: null
};

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function stopStream(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop());
}

function useVideoStream(
  enabled: boolean,
  deviceId: string,
  restartToken: number,
  onTrackEnded: (kind: MediaTrackKind) => void
): VideoStreamState {
  const [state, setState] = useState<VideoStreamState>(EMPTY_VIDEO_STATE);

  useEffect(() => {
    let disposed = false;
    let stream: MediaStream | null = null;
    let track: MediaStreamTrack | null = null;
    const handleEnded = (): void => {
      console.error('The selected camera track ended.');
      onTrackEnded('video');
    };

    if (!enabled || !deviceId) {
      setState(EMPTY_VIDEO_STATE);
      return undefined;
    }

    setState({ stream: null, details: null, isLoading: true, error: null });

    const openStream = async (): Promise<void> => {
      try {
        stream = await requestMediaStreamWithTimeout(() =>
          navigator.mediaDevices.getUserMedia({
            video: createVideoTrackConstraints(deviceId),
            audio: false
          })
        );

        if (disposed) {
          stopStream(stream);
          return;
        }

        track = stream.getVideoTracks()[0] ?? null;

        if (!track) {
          throw new Error('The selected camera did not provide a usable track.');
        }

        await track.applyConstraints(
          createPreferredVideoTrackConstraints(track.getCapabilities())
        );

        if (disposed) {
          stopStream(stream);
          return;
        }

        track.contentHint = 'motion';
        track.addEventListener('ended', handleEnded);
        setState({
          stream,
          details: track.getSettings(),
          isLoading: false,
          error: null
        });
      } catch (streamError) {
        console.error('Could not open the selected camera.', streamError);
        stopStream(stream);

        if (!disposed) {
          setState({
            stream: null,
            details: null,
            isLoading: false,
            error: `Could not open the selected camera: ${describeError(streamError)}`
          });
        }
      }
    };

    void openStream();

    return () => {
      disposed = true;
      track?.removeEventListener('ended', handleEnded);
      stopStream(stream);
    };
  }, [deviceId, enabled, onTrackEnded, restartToken]);

  return state;
}

function useAudioStream(
  enabled: boolean,
  deviceId: string,
  restartToken: number,
  processing: AudioProcessingSettings,
  onTrackEnded: (kind: MediaTrackKind) => void
): AudioStreamState {
  const [state, setState] = useState<AudioStreamState>(EMPTY_AUDIO_STATE);
  const { echoCancellation, noiseSuppression, autoGainControl } = processing;

  useEffect(() => {
    let disposed = false;
    let stream: MediaStream | null = null;
    let track: MediaStreamTrack | null = null;
    const handleEnded = (): void => {
      console.error('The selected microphone track ended.');
      onTrackEnded('audio');
    };

    if (!enabled || !deviceId || isReservedAudioDeviceId(deviceId)) {
      setState(EMPTY_AUDIO_STATE);
      return undefined;
    }

    setState({ stream: null, isLoading: true, error: null });

    const openStream = async (): Promise<void> => {
      try {
        stream = await requestMediaStreamWithTimeout(() =>
          navigator.mediaDevices.getUserMedia({
            video: false,
            audio: createAudioTrackConstraints(deviceId, {
              echoCancellation,
              noiseSuppression,
              autoGainControl
            })
          })
        );

        if (disposed) {
          stopStream(stream);
          return;
        }

        track = stream.getAudioTracks()[0] ?? null;

        if (!track) {
          throw new Error('The selected microphone did not provide a usable track.');
        }

        track.addEventListener('ended', handleEnded);
        setState({ stream, isLoading: false, error: null });
      } catch (streamError) {
        console.error('Could not open the selected microphone.', streamError);
        stopStream(stream);

        if (!disposed) {
          setState({
            stream: null,
            isLoading: false,
            error: `Could not open the selected microphone: ${describeError(streamError)}`
          });
        }
      }
    };

    void openStream();

    return () => {
      disposed = true;
      track?.removeEventListener('ended', handleEnded);
      stopStream(stream);
    };
  }, [
    autoGainControl,
    deviceId,
    echoCancellation,
    enabled,
    noiseSuppression,
    onTrackEnded,
    restartToken
  ]);

  return state;
}

export function useMediaStreams(options: UseMediaStreamsOptions): MediaStreamsState {
  const {
    enabled,
    videoDeviceId,
    audioDeviceId,
    echoCancellation,
    noiseSuppression,
    autoGainControl,
    onTrackEnded
  } = options;
  const [videoRestartToken, setVideoRestartToken] = useState(0);
  const [audioRestartToken, setAudioRestartToken] = useState(0);

  const video = useVideoStream(
    enabled,
    videoDeviceId,
    videoRestartToken,
    onTrackEnded
  );
  const audio = useAudioStream(
    enabled,
    audioDeviceId,
    audioRestartToken,
    { echoCancellation, noiseSuppression, autoGainControl },
    onTrackEnded
  );

  const restart = useCallback((kind: MediaTrackKind): void => {
    if (kind === 'video') {
      setVideoRestartToken((current) => current + 1);
    } else {
      setAudioRestartToken((current) => current + 1);
    }
  }, []);

  return {
    videoStream: video.stream,
    audioStream: audio.stream,
    videoDetails: video.details,
    isLoading: video.isLoading || audio.isLoading,
    error: video.error ?? audio.error,
    restart
  };
}
