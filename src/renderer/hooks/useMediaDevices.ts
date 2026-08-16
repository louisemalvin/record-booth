import { useCallback, useEffect, useState } from 'react';
import { isReservedAudioDeviceId } from '../../shared/settings';

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function stopTracks(stream: MediaStream): void {
  stream.getTracks().forEach((track) => track.stop());
}

export interface MediaDeviceLists {
  videoDevices: MediaDeviceInfo[];
  audioDevices: MediaDeviceInfo[];
  isLoading: boolean;
  isReady: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function filterSelectableAudioDevices(devices: MediaDeviceInfo[]): MediaDeviceInfo[] {
  return devices.filter(
    (device) => device.kind === 'audioinput' && !isReservedAudioDeviceId(device.deviceId)
  );
}

export function hasExactPhysicalAudioDevice(
  devices: MediaDeviceInfo[],
  deviceId: string
): boolean {
  return (
    deviceId.length > 0 &&
    !isReservedAudioDeviceId(deviceId) &&
    filterSelectableAudioDevices(devices).some((device) => device.deviceId === deviceId)
  );
}

export function useMediaDevices(enabled: boolean): MediaDeviceLists {
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enumerate = useCallback(async (): Promise<void> => {
    if (!navigator.mediaDevices?.enumerateDevices) {
      setError('This Linux build does not provide browser media device enumeration.');
      setIsReady(true);
      return;
    }

    setIsLoading(true);

    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      setVideoDevices(devices.filter((device) => device.kind === 'videoinput'));
      setAudioDevices(filterSelectableAudioDevices(devices));
      setError(null);
    } catch (enumerationError) {
      setError(`Could not enumerate media devices: ${describeError(enumerationError)}`);
    } finally {
      setIsLoading(false);
      setIsReady(true);
    }
  }, []);

  const requestPermissionAndEnumerate = useCallback(async (): Promise<void> => {
    setIsLoading(true);

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('This Linux build does not provide getUserMedia.');
      }

      const temporaryStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });
      stopTracks(temporaryStream);
    } catch (permissionError) {
      setError(`Camera or microphone permission failed: ${describeError(permissionError)}`);
    }

    await enumerate();
  }, [enumerate]);

  const refresh = useCallback(async (): Promise<void> => {
    await enumerate();
  }, [enumerate]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    void requestPermissionAndEnumerate();
  }, [enabled, requestPermissionAndEnumerate]);

  useEffect(() => {
    if (!enabled || !navigator.mediaDevices?.addEventListener) {
      return;
    }

    const handleDeviceChange = (): void => {
      void refresh();
    };

    navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange);

    return () => {
      navigator.mediaDevices.removeEventListener('devicechange', handleDeviceChange);
    };
  }, [enabled, refresh]);

  return { videoDevices, audioDevices, isLoading, isReady, error, refresh };
}
