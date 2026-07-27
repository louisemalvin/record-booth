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

export type MediaTrackKind = 'video' | 'audio';

interface UseMediaStreamsOptions extends AudioProcessingSettings {
  enabled: boolean;
  videoDeviceId: string;
  audioDeviceId: string;
  onTrackEnded: (kind: MediaTrackKind) => void;
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function stopStream(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop());
}

export function useMediaStreams(options: UseMediaStreamsOptions): MediaStreamsState {
  const [state, setState] = useState<MediaStreamsState>({
    videoStream: null,
    audioStream: null,
    videoDetails: null,
    isLoading: false,
    error: null
  });

  const {
    enabled,
    videoDeviceId,
    audioDeviceId,
    echoCancellation,
    noiseSuppression,
    autoGainControl,
    onTrackEnded
  } = options;

  useEffect(() => {
    let disposed = false;
    let videoStream: MediaStream | null = null;
    let audioStream: MediaStream | null = null;
    let videoTrack: MediaStreamTrack | null = null;
    let audioTrack: MediaStreamTrack | null = null;
    let handleVideoEnded: (() => void) | null = null;
    let handleAudioEnded: (() => void) | null = null;

    if (!enabled) {
      setState({
        videoStream: null,
        audioStream: null,
        videoDetails: null,
        isLoading: false,
        error: null
      });

      return undefined;
    }

    setState((current) => ({ ...current, isLoading: true, error: null }));

    const openStreams = async (): Promise<void> => {
      try {
        const videoConstraints: MediaTrackConstraints = {
          deviceId: videoDeviceId ? { exact: videoDeviceId } : undefined,
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          aspectRatio: { ideal: 16 / 9 },
          frameRate: { ideal: 30 }
        };
        const audioConstraints: MediaTrackConstraints = {
          deviceId: audioDeviceId ? { exact: audioDeviceId } : undefined,
          echoCancellation,
          noiseSuppression,
          autoGainControl
        };

        videoStream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false
        });
        audioStream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: audioConstraints
        });

        if (disposed) {
          stopStream(videoStream);
          stopStream(audioStream);
          return;
        }

        videoTrack = videoStream.getVideoTracks()[0] ?? null;
        audioTrack = audioStream.getAudioTracks()[0] ?? null;

        if (!videoTrack || !audioTrack) {
          throw new Error('The selected camera or microphone did not provide a usable track.');
        }

        handleVideoEnded = (): void => onTrackEnded('video');
        handleAudioEnded = (): void => onTrackEnded('audio');
        videoTrack.addEventListener('ended', handleVideoEnded);
        audioTrack.addEventListener('ended', handleAudioEnded);

        setState({
          videoStream,
          audioStream,
          videoDetails: videoTrack.getSettings(),
          isLoading: false,
          error: null
        });
      } catch (streamError) {
        stopStream(videoStream);
        stopStream(audioStream);

        if (!disposed) {
          setState({
            videoStream: null,
            audioStream: null,
            videoDetails: null,
            isLoading: false,
            error: `Could not open the selected camera or microphone: ${describeError(streamError)}`
          });
        }
      }
    };

    void openStreams();

    return () => {
      disposed = true;
      if (videoTrack && handleVideoEnded) {
        videoTrack.removeEventListener('ended', handleVideoEnded);
      }
      if (audioTrack && handleAudioEnded) {
        audioTrack.removeEventListener('ended', handleAudioEnded);
      }
      stopStream(videoStream);
      stopStream(audioStream);
    };
  }, [
    enabled,
    videoDeviceId,
    audioDeviceId,
    echoCancellation,
    noiseSuppression,
    autoGainControl,
    onTrackEnded
  ]);

  return state;
}
