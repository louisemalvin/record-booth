import type { ReactElement } from 'react';
import type { AppSettings } from '../../shared/types';
import { MAXIMUM_DURATION_SECONDS, MINIMUM_DURATION_SECONDS } from '../../shared/settings';
import type { VideoTrackDetails } from '../hooks/useMediaStreams';
import { CameraPreview } from './CameraPreview';
import { MicrophoneMeter } from './MicrophoneMeter';

interface SetupScreenProps {
  settings: AppSettings;
  videoDevices: MediaDeviceInfo[];
  audioDevices: MediaDeviceInfo[];
  videoStream: MediaStream | null;
  audioLevel: number;
  videoDetails: VideoTrackDetails | null;
  isLoadingDevices: boolean;
  isLoadingStreams: boolean;
  technicalError: string | null;
  onVideoDeviceChange: (deviceId: string) => void;
  onAudioDeviceChange: (deviceId: string) => void;
  onSettingChange: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  onChooseOutputDirectory: () => void;
  onRefreshDevices: () => void;
  onStartBooth: () => void;
}

function deviceLabel(device: MediaDeviceInfo, index: number, kind: 'Camera' | 'Microphone'): string {
  return device.label || `${kind} ${index + 1}`;
}

export function SetupScreen({
  settings,
  videoDevices,
  audioDevices,
  videoStream,
  audioLevel,
  videoDetails,
  isLoadingDevices,
  isLoadingStreams,
  technicalError,
  onVideoDeviceChange,
  onAudioDeviceChange,
  onSettingChange,
  onChooseOutputDirectory,
  onRefreshDevices,
  onStartBooth
}: SetupScreenProps): ReactElement {
  const resolution = videoDetails?.width && videoDetails.height
    ? `${videoDetails.width} × ${videoDetails.height}`
    : 'No active camera';
  const frameRate = videoDetails?.frameRate ? ` @ ${Math.round(videoDetails.frameRate)} fps` : '';

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
        <section>
          <h1 className="mb-4 text-2xl font-semibold">Wedding Message Booth - Setup</h1>
          <div className="overflow-hidden rounded border border-slate-300 bg-slate-900">
            <CameraPreview stream={videoStream} />
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Active camera: {resolution}{frameRate}
          </p>
          <div className="mt-4">
            <MicrophoneMeter level={audioLevel} showLabel />
          </div>
        </section>

        <section className="space-y-5 rounded border border-slate-300 bg-white p-5">
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="video-device">
              Webcam
            </label>
            <select
              id="video-device"
              className="w-full rounded border border-slate-300 p-2"
              value={settings.videoDeviceId}
              onChange={(event) => onVideoDeviceChange(event.target.value)}
            >
              {videoDevices.length === 0 ? <option value="">No webcams found</option> : null}
              {videoDevices.map((device, index) => (
                <option key={device.deviceId} value={device.deviceId}>
                  {deviceLabel(device, index, 'Camera')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="audio-device">
              Microphone
            </label>
            <select
              id="audio-device"
              className="w-full rounded border border-slate-300 p-2"
              value={settings.audioDeviceId}
              onChange={(event) => onAudioDeviceChange(event.target.value)}
            >
              {audioDevices.length === 0 ? <option value="">No microphones found</option> : null}
              {audioDevices.map((device, index) => (
                <option key={device.deviceId} value={device.deviceId}>
                  {deviceLabel(device, index, 'Microphone')}
                </option>
              ))}
            </select>
          </div>

          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-medium">Audio processing</legend>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={settings.echoCancellation}
                onChange={(event) => onSettingChange('echoCancellation', event.target.checked)}
              />
              Echo cancellation
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={settings.noiseSuppression}
                onChange={(event) => onSettingChange('noiseSuppression', event.target.checked)}
              />
              Noise suppression
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={settings.autoGainControl}
                onChange={(event) => onSettingChange('autoGainControl', event.target.checked)}
              />
              Automatic gain control
            </label>
          </fieldset>

          <div>
            <div className="mb-1 text-sm font-medium">Output folder</div>
            <p className="mb-2 break-all rounded bg-slate-100 p-2 text-sm">{settings.outputDirectory}</p>
            <button
              type="button"
              className="rounded border border-slate-400 px-3 py-2 text-sm hover:bg-slate-100"
              onClick={onChooseOutputDirectory}
            >
              Choose Folder
            </button>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="maximum-duration">
              Maximum recording duration (seconds)
            </label>
            <input
              id="maximum-duration"
              type="number"
              min={MINIMUM_DURATION_SECONDS}
              max={MAXIMUM_DURATION_SECONDS}
              step={1}
              className="w-full rounded border border-slate-300 p-2"
              value={settings.maximumDurationSeconds}
              onChange={(event) => {
                const value = Number(event.target.value);
                onSettingChange(
                  'maximumDurationSeconds',
                  Number.isFinite(value) ? value : MINIMUM_DURATION_SECONDS
                );
              }}
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="rounded border border-slate-400 px-3 py-2 text-sm hover:bg-slate-100 disabled:opacity-50"
              onClick={onRefreshDevices}
              disabled={isLoadingDevices}
            >
              {isLoadingDevices ? 'Refreshing...' : 'Refresh devices'}
            </button>
            <button
              type="button"
              className="rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              onClick={onStartBooth}
              disabled={isLoadingDevices || isLoadingStreams || !videoStream}
            >
              Start Booth
            </button>
          </div>

          {technicalError ? (
            <p className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">
              {technicalError}
            </p>
          ) : null}
        </section>
      </div>
    </main>
  );
}
