import { useCallback, useEffect, useState } from 'react';
import {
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
  isLoadingVideo: boolean;
  isLoadingAudio: boolean;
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
  compatibilityMode: boolean,
  onTrackEnded: (kind: MediaTrackKind) => void
): VideoStreamState {
  const [state, setState] = useState<VideoStreamState>(EMPTY_VIDEO_STATE);

  useEffect(() => {
    let disposed = false;
    let stream: MediaStream | null = null;
    let track: MediaStreamTrack | null = null;
    const handleEnded = (): void => onTrackEnded('video');

    if (!enabled) {
      setState(EMPTY_VIDEO_STATE);
      return undefined;
    }

    setState({
      stream: null,
      details: null,
      isLoading: true,
      error: null
    });

    const openStream = async (): Promise<void> => {
      try {
        stream = await requestMediaStreamWithTimeout(() =>
          navigator.mediaDevices.getUserMedia({
            video: createVideoTrackConstraints(deviceId, compatibilityMode),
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

        track.contentHint = 'motion';
        track.addEventListener('ended', handleEnded);
        setState({
          stream,
          details: track.getSettings(),
          isLoading: false,
          error: null
        });
      } catch (streamError) {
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
  }, [compatibilityMode, deviceId, enabled, onTrackEnded, restartToken]);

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
    const handleEnded = (): void => onTrackEnded('audio');

    if (!enabled) {
      setState(EMPTY_AUDIO_STATE);
      return undefined;
    }

    setState({
      stream: null,
      isLoading: true,
      error: null
    });

    const openStream = async (): Promise<void> => {
      try {
        stream = await requestMediaStreamWithTimeout(() =>
          navigator.mediaDevices.getUserMedia({
            video: false,
            audio: {
              deviceId: deviceId ? { exact: deviceId } : undefined,
              echoCancellation,
              noiseSuppression,
              autoGainControl
            }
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
        setState({
          stream,
          isLoading: false,
          error: null
        });
      } catch (streamError) {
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
  const [videoRestartState, setVideoRestartState] = useState({
    deviceId: videoDeviceId,
    token: 0,
    compatibilityMode: false
  });
  const [audioRestartToken, setAudioRestartToken] = useState(0);
  const activeVideoRestartState =
    videoRestartState.deviceId === videoDeviceId
      ? videoRestartState
      : {
          deviceId: videoDeviceId,
          token: 0,
          compatibilityMode: false
        };

  useEffect(() => {
    if (videoRestartState.deviceId !== videoDeviceId) {
      setVideoRestartState({
        deviceId: videoDeviceId,
        token: 0,
        compatibilityMode: false
      });
    }
  }, [videoDeviceId, videoRestartState.deviceId]);

  const video = useVideoStream(
    enabled,
    videoDeviceId,
    activeVideoRestartState.token,
    activeVideoRestartState.compatibilityMode,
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
      setVideoRestartState((current) => {
        const activeState =
          current.deviceId === videoDeviceId
            ? current
            : {
                deviceId: videoDeviceId,
                token: 0,
                compatibilityMode: false
              };

        return {
          ...activeState,
          token: activeState.token + 1,
          compatibilityMode: true
        };
      });
    } else {
      setAudioRestartToken((current) => current + 1);
    }
  }, [videoDeviceId]);

  return {
    videoStream: video.stream,
    audioStream: audio.stream,
    videoDetails: video.details,
    isLoading: video.isLoading || audio.isLoading,
    isLoadingVideo: video.isLoading,
    isLoadingAudio: audio.isLoading,
    error: video.error ?? audio.error,
    restart
  };
}
