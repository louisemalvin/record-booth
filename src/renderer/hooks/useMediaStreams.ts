import { useEffect, useState } from 'react';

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
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            deviceId: deviceId ? { exact: deviceId } : undefined,
            width: { ideal: 1920 },
            height: { ideal: 1080 },
            aspectRatio: { ideal: 16 / 9 },
            frameRate: { ideal: 30 }
          },
          audio: false
        });

        if (disposed) {
          stopStream(stream);
          return;
        }

        track = stream.getVideoTracks()[0] ?? null;

        if (!track) {
          throw new Error('The selected camera did not provide a usable track.');
        }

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
  }, [deviceId, enabled, onTrackEnded]);

  return state;
}

function useAudioStream(
  enabled: boolean,
  deviceId: string,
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
        stream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: {
            deviceId: deviceId ? { exact: deviceId } : undefined,
            echoCancellation,
            noiseSuppression,
            autoGainControl
          }
        });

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
    onTrackEnded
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
  const video = useVideoStream(enabled, videoDeviceId, onTrackEnded);
  const audio = useAudioStream(
    enabled,
    audioDeviceId,
    { echoCancellation, noiseSuppression, autoGainControl },
    onTrackEnded
  );

  return {
    videoStream: video.stream,
    audioStream: audio.stream,
    videoDetails: video.details,
    isLoading: video.isLoading || audio.isLoading,
    error: video.error ?? audio.error
  };
}
