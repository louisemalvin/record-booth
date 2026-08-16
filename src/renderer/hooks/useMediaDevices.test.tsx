import { act, create } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  filterSelectableAudioDevices,
  hasExactPhysicalAudioDevice,
  useMediaDevices
} from './useMediaDevices';

interface HarnessProps {
  expose: (value: ReturnType<typeof useMediaDevices>) => void;
}

function DeviceHarness({ expose }: HarnessProps): null {
  expose(useMediaDevices(true));
  return null;
}

describe('physical microphone selection', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('filters reserved aliases and cannot treat them as exact physical devices', () => {
    const devices = [
      { kind: 'audioinput', deviceId: 'default', label: 'Default' },
      { kind: 'audioinput', deviceId: 'communications', label: 'Communications' },
      { kind: 'audioinput', deviceId: 'microphone-1', label: 'Wedding microphone' },
      { kind: 'videoinput', deviceId: 'camera-1', label: 'Camera' }
    ] as MediaDeviceInfo[];

    expect(filterSelectableAudioDevices(devices).map((device) => device.deviceId)).toEqual([
      'microphone-1'
    ]);
    expect(hasExactPhysicalAudioDevice(devices, 'default')).toBe(false);
    expect(hasExactPhysicalAudioDevice(devices, 'communications')).toBe(false);
    expect(hasExactPhysicalAudioDevice(devices, 'microphone-1')).toBe(true);
  });

  it('enumerates only named microphones after temporary permission bootstrap', async () => {
    const devices = [
      { kind: 'audioinput', deviceId: 'default', label: 'Default' },
      { kind: 'audioinput', deviceId: 'communications', label: 'Communications' },
      { kind: 'audioinput', deviceId: 'microphone-1', label: 'Wedding microphone' },
      { kind: 'videoinput', deviceId: 'camera-1', label: 'Wedding camera' }
    ] as MediaDeviceInfo[];
    const stop = vi.fn();
    const getUserMedia = vi.fn().mockResolvedValue({
      getTracks: () => [{ stop }]
    });
    const enumerateDevices = vi.fn().mockResolvedValue(devices);
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia,
        enumerateDevices,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn()
      }
    });

    let current: ReturnType<typeof useMediaDevices> | undefined;
    let renderer: ReturnType<typeof create>;
    await act(async () => {
      renderer = create(
        <DeviceHarness
          expose={(value) => {
            current = value;
          }}
        />
      );
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(getUserMedia).toHaveBeenCalledWith({ video: true, audio: true });
    expect(stop).toHaveBeenCalledTimes(1);
    const snapshot = current as ReturnType<typeof useMediaDevices>;
    expect(snapshot.audioDevices.map((device) => device.deviceId)).toEqual(['microphone-1']);
    expect(snapshot.videoDevices.map((device) => device.deviceId)).toEqual(['camera-1']);
    expect(snapshot.isReady).toBe(true);
    await act(async () => renderer!.unmount());
  });
});
