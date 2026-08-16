import type { ReactElement } from 'react';
import type { AppSettings } from '../../shared/types';
import { isReservedAudioDeviceId } from '../../shared/settings';
import {
  MAXIMUM_DURATION_SECONDS,
  MAXIMUM_MICROPHONE_GAIN_DB,
  MINIMUM_DURATION_SECONDS,
  MINIMUM_MICROPHONE_GAIN_DB
} from '../../shared/settings';
import type { AudioLevelReading } from '../audio-level';
import type { VideoTrackDetails } from '../hooks/useMediaStreams';
import { CameraPreview } from './CameraPreview';
import { MicrophoneMeter } from './MicrophoneMeter';
import { BoothButton } from './ui/BoothButton';
import { BoothReadout } from './ui/BoothReadout';
import { GrainOverlay } from './ui/GrainOverlay';

interface SetupScreenProps {
  settings: AppSettings;
  videoDevices: MediaDeviceInfo[];
  audioDevices: MediaDeviceInfo[];
  videoStream: MediaStream | null;
  audioReading: AudioLevelReading;
  videoDetails: VideoTrackDetails | null;
  isLoadingDevices: boolean;
  isLoadingStreams: boolean;
  canStart: boolean;
  isRecoveringCamera: boolean;
  technicalError: string | null;
  recoveryNotice: string | null;
  onVideoDeviceChange: (deviceId: string) => void;
  onAudioDeviceChange: (deviceId: string) => void;
  onSettingChange: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  onChooseOutputDirectory: () => void;
  onRefreshDevices: () => void;
  onVideoChecking: () => void;
  onVideoHealthy: () => void;
  onVideoStalled: () => void;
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
  audioReading,
  videoDetails,
  isLoadingDevices,
  isLoadingStreams,
  canStart,
  isRecoveringCamera,
  technicalError,
  recoveryNotice,
  onVideoDeviceChange,
  onAudioDeviceChange,
  onSettingChange,
  onChooseOutputDirectory,
  onRefreshDevices,
  onVideoChecking,
  onVideoHealthy,
  onVideoStalled,
  onStartBooth
}: SetupScreenProps): ReactElement {
  const selectedCameraUnavailable =
    settings.videoDeviceId.length > 0 &&
    !videoDevices.some((device) => device.deviceId === settings.videoDeviceId);
  const selectedMicrophoneUnavailable =
    settings.audioDeviceId.length > 0 &&
    !isReservedAudioDeviceId(settings.audioDeviceId) &&
    !audioDevices.some((device) => device.deviceId === settings.audioDeviceId);
  const resolution = videoDetails?.width && videoDetails.height
    ? `${videoDetails.width} × ${videoDetails.height}`
    : 'No camera';
  const frameRate = videoDetails?.frameRate
    ? `${Math.round(videoDetails.frameRate)} fps`
    : 'Waiting';
  const selectableAudioDevices = audioDevices.filter(
    (device) => !isReservedAudioDeviceId(device.deviceId)
  );

  return (
    <main className="booth-screen setup-screen">
      <GrainOverlay />

      <div className="setup-layout">
        <header className="setup-header">
          <div>
            <p>Organiser</p>
            <h1>Booth setup</h1>
          </div>
        </header>

        <section className="setup-preview-column" aria-labelledby="preview-heading">
          <div className="setup-section-heading">
            <div>
              <span>Live check</span>
              <h2 id="preview-heading">Camera and microphone</h2>
            </div>
            <div className="setup-readouts">
              <BoothReadout label="Resolution" value={resolution} />
              <BoothReadout label="Frame rate" value={frameRate} />
            </div>
          </div>

          <div className="setup-preview-frame">
            <CameraPreview
              stream={videoStream}
              onChecking={onVideoChecking}
              onHealthy={onVideoHealthy}
              onStalled={onVideoStalled}
            />
            {isRecoveringCamera ? (
              <div className="camera-recovery-status" role="status">
                <span aria-hidden="true" />
                Reopening camera
              </div>
            ) : null}
          </div>

          <div className="setup-microphone">
            <MicrophoneMeter reading={audioReading} showLabel />
          </div>
        </section>

        <section className="booth-surface setup-settings" aria-labelledby="settings-heading">
          <div className="setup-settings-heading">
            <span>Configuration</span>
            <h2 id="settings-heading">Guest session</h2>
          </div>

          <div className="setup-field-group">
            <label htmlFor="video-device">Webcam</label>
            <select
              id="video-device"
              className="booth-field"
              value={settings.videoDeviceId}
              onChange={(event) => onVideoDeviceChange(event.target.value)}
            >
              <option value="" disabled>
                Select a camera
              </option>
              {selectedCameraUnavailable ? (
                <option value={settings.videoDeviceId} disabled>
                  Selected camera unavailable
                </option>
              ) : null}
              {videoDevices.map((device, index) => (
                <option key={device.deviceId} value={device.deviceId}>
                  {deviceLabel(device, index, 'Camera')}
                </option>
              ))}
            </select>
          </div>

          <div className="setup-field-group">
            <label htmlFor="audio-device">Microphone</label>
            <select
              id="audio-device"
              className="booth-field"
              value={settings.audioDeviceId}
              onChange={(event) => onAudioDeviceChange(event.target.value)}
            >
              <option value="" disabled>
                Select a microphone
              </option>
              {selectedMicrophoneUnavailable ? (
                <option value={settings.audioDeviceId} disabled>
                  Selected microphone unavailable
                </option>
              ) : null}
              {selectableAudioDevices.map((device, index) => (
                <option key={device.deviceId} value={device.deviceId}>
                  {deviceLabel(device, index, 'Microphone')}
                </option>
              ))}
            </select>
          </div>

          <fieldset className="setup-checkboxes">
            <legend>Audio processing</legend>
            <label>
              <input
                type="checkbox"
                checked={settings.echoCancellation}
                onChange={(event) => onSettingChange('echoCancellation', event.target.checked)}
              />
              Echo cancellation
            </label>
            <label>
              <input
                type="checkbox"
                checked={settings.noiseSuppression}
                onChange={(event) => onSettingChange('noiseSuppression', event.target.checked)}
              />
              Noise suppression
            </label>
            <label>
              <input
                type="checkbox"
                checked={settings.autoGainControl}
                onChange={(event) => onSettingChange('autoGainControl', event.target.checked)}
              />
              Automatic gain control
            </label>
          </fieldset>

          <div className="setup-field-group setup-gain-field">
            <label htmlFor="microphone-gain">
              Microphone gain
              <span>
                {settings.microphoneGainDb > 0 ? '+' : ''}
                {settings.microphoneGainDb} dB
              </span>
            </label>
            <input
              id="microphone-gain"
              type="range"
              min={MINIMUM_MICROPHONE_GAIN_DB}
              max={MAXIMUM_MICROPHONE_GAIN_DB}
              step={1}
              value={settings.microphoneGainDb}
              onChange={(event) =>
                onSettingChange('microphoneGainDb', Number(event.target.value))
              }
            />
            <p>Aim for green while speaking at guest distance.</p>
          </div>

          <div className="setup-session-details">
            <div className="setup-field-group">
              <span className="setup-field-label">Output folder</span>
              <p className="setup-output-path" title={settings.outputDirectory}>
                {settings.outputDirectory}
              </p>
              <BoothButton
                variant="secondary"
                size="compact"
                onClick={onChooseOutputDirectory}
              >
                Choose folder
              </BoothButton>
            </div>

            <div className="setup-field-group">
              <label htmlFor="maximum-duration">
                Maximum duration
                <span>seconds</span>
              </label>
              <input
                id="maximum-duration"
                type="number"
                min={MINIMUM_DURATION_SECONDS}
                max={MAXIMUM_DURATION_SECONDS}
                step={1}
                className="booth-field"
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
          </div>

          {recoveryNotice ? (
            <p className="setup-notice" role="status">
              {recoveryNotice}
            </p>
          ) : null}

          {technicalError ? (
            <p className="setup-error" role="alert">
              {technicalError}
            </p>
          ) : null}

          <div className="setup-actions">
            <BoothButton
              variant="secondary"
              size="compact"
              onClick={onRefreshDevices}
              disabled={isLoadingDevices}
            >
              {isLoadingDevices ? 'Refreshing...' : 'Refresh devices'}
            </BoothButton>
            <BoothButton
              onClick={onStartBooth}
              disabled={isLoadingDevices || isLoadingStreams || !canStart}
            >
              {isLoadingStreams ? 'Opening devices...' : 'Start booth'}
            </BoothButton>
          </div>
        </section>
      </div>
    </main>
  );
}
