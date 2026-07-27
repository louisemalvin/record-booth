import { useCallback, useEffect, useReducer, useState, type ReactElement } from 'react';
import { clampMaximumDuration } from '../shared/settings';
import type { AppSettings } from '../shared/types';
import { EndScreen } from './components/EndScreen';
import { ErrorScreen } from './components/ErrorScreen';
import { IdleScreen } from './components/IdleScreen';
import { LoadingScreen } from './components/LoadingScreen';
import { ReadyScreen } from './components/ReadyScreen';
import { RecordingScreen } from './components/RecordingScreen';
import { SetupScreen } from './components/SetupScreen';
import { useCountdown } from './hooks/useCountdown';
import { useMediaDevices } from './hooks/useMediaDevices';
import { useMediaStreams, type MediaTrackKind } from './hooks/useMediaStreams';
import { useMicrophoneLevel } from './hooks/useMicrophoneLevel';
import { type StopReason, useRecorder } from './hooks/useRecorder';
import { appReducer, initialAppViewState } from './state/app-reducer';

const END_SCREEN_DURATION_SECONDS = 5;

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function hasLiveTrack(stream: MediaStream | null, kind: 'video' | 'audio'): boolean {
  return Boolean(stream?.getTracks().some((track) => track.kind === kind && track.readyState === 'live'));
}

export function App(): ReactElement {
  const [appView, dispatch] = useReducer(appReducer, initialAppViewState);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [organiserError, setOrganiserError] = useState<string | null>(null);

  const [endedTrack, setEndedTrack] = useState<MediaTrackKind | null>(null);
  const handleTrackEndedWithState = useCallback((kind: MediaTrackKind): void => {
    setEndedTrack(kind);
  }, []);

  useEffect(() => {
    let mounted = true;

    void window.booth
      .loadSettings()
      .then((loadedSettings) => {
        if (mounted) {
          setSettings(loadedSettings);
        }
      })
      .catch((error: unknown) => {
        if (mounted) {
          setSettingsError(`Could not load application settings: ${describeError(error)}`);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    return window.booth.onSaveError((message) => {
      setOrganiserError(message);
    });
  }, []);

  const mediaDevices = useMediaDevices(settings !== null);

  const streams = useMediaStreams({
    enabled: settings !== null && mediaDevices.isReady,
    videoDeviceId: settings?.videoDeviceId ?? '',
    audioDeviceId: settings?.audioDeviceId ?? '',
    echoCancellation: settings?.echoCancellation ?? false,
    noiseSuppression: settings?.noiseSuppression ?? false,
    autoGainControl: settings?.autoGainControl ?? false,
    onTrackEnded: handleTrackEndedWithState
  });

  const audioLevel = useMicrophoneLevel(streams.audioStream);

  const persistSettings = useCallback(async (nextSettings: AppSettings): Promise<void> => {
    setSettings(nextSettings);

    try {
      await window.booth.saveSettings(nextSettings);
      setSettingsError(null);
    } catch (error) {
      setSettingsError(`Could not save application settings: ${describeError(error)}`);
    }
  }, []);

  useEffect(() => {
    if (!settings || !mediaDevices.isReady) {
      return;
    }

    const firstVideoDeviceId = mediaDevices.videoDevices[0]?.deviceId;
    const firstAudioDeviceId = mediaDevices.audioDevices[0]?.deviceId;
    const nextVideoDeviceId =
      mediaDevices.videoDevices.length > 0 &&
      !mediaDevices.videoDevices.some((device) => device.deviceId === settings.videoDeviceId)
        ? firstVideoDeviceId ?? ''
        : settings.videoDeviceId;
    const nextAudioDeviceId =
      mediaDevices.audioDevices.length > 0 &&
      !mediaDevices.audioDevices.some((device) => device.deviceId === settings.audioDeviceId)
        ? firstAudioDeviceId ?? ''
        : settings.audioDeviceId;

    if (
      nextVideoDeviceId !== settings.videoDeviceId ||
      nextAudioDeviceId !== settings.audioDeviceId
    ) {
      void persistSettings({
        ...settings,
        videoDeviceId: nextVideoDeviceId,
        audioDeviceId: nextAudioDeviceId
      });
    }
  }, [mediaDevices.audioDevices, mediaDevices.isReady, mediaDevices.videoDevices, persistSettings, settings]);

  const handleSettingChange = useCallback(
    <K extends keyof AppSettings>(key: K, value: AppSettings[K]): void => {
      if (!settings) {
        return;
      }

      const nextValue =
        key === 'maximumDurationSeconds'
          ? clampMaximumDuration(Number(value))
          : value;
      void persistSettings({ ...settings, [key]: nextValue } as AppSettings);
    },
    [persistSettings, settings]
  );

  const handleChooseOutputDirectory = useCallback(async (): Promise<void> => {
    if (!settings) {
      return;
    }

    try {
      const directory = await window.booth.chooseOutputDirectory();

      if (directory) {
        await persistSettings({ ...settings, outputDirectory: directory });
      }
    } catch (error) {
      setSettingsError(`Could not choose an output directory: ${describeError(error)}`);
    }
  }, [persistSettings, settings]);

  const handleStartBooth = useCallback(async (): Promise<void> => {
    if (!settings) {
      return;
    }

    setSettingsError(null);
    setOrganiserError(null);

    if (!hasLiveTrack(streams.videoStream, 'video')) {
      setSettingsError('The selected webcam is not available.');
      return;
    }

    if (!hasLiveTrack(streams.audioStream, 'audio')) {
      setSettingsError('The selected microphone is not available.');
      return;
    }

    try {
      const validation = await window.booth.validateOutputDirectory(settings.outputDirectory);

      if (!validation.valid) {
        setSettingsError(validation.error ?? 'The output directory could not be used.');
        return;
      }

      await window.booth.saveSettings(settings);
      await window.booth.enterKiosk();
      dispatch({ type: 'START_BOOTH' });
    } catch (error) {
      setSettingsError(`Could not start the booth: ${describeError(error)}`);
    }
  }, [settings, streams.audioStream, streams.videoStream]);

  const handleStopRequested = useCallback((reason: StopReason): void => {
    if (reason === 'organiser-exit') {
      return;
    }

    dispatch({ type: 'STOP_RECORDING' });
  }, []);

  const handleRecorderError = useCallback((message: string): void => {
    dispatch({ type: 'FAIL', message });
  }, []);

  const recorder = useRecorder({
    videoStream: streams.videoStream,
    audioStream: streams.audioStream,
    maximumDurationSeconds: settings?.maximumDurationSeconds ?? 120,
    onStopRequested: handleStopRequested,
    onError: handleRecorderError,
    onSaveError: setOrganiserError
  });
  const {
    start: startRecording,
    stop: stopRecording,
    remainingSeconds
  } = recorder;

  useEffect(() => {
    if (streams.error && appView.state !== 'setup' && appView.state !== 'error') {
      dispatch({ type: 'FAIL', message: streams.error });
    }
  }, [appView.state, streams.error]);

  const handleStartRecording = useCallback((): void => {
    if (startRecording()) {
      dispatch({ type: 'START_RECORDING' });
    }
  }, [startRecording]);

  useEffect(() => {
    if (!endedTrack) {
      return;
    }

    setEndedTrack(null);

    if (appView.state === 'recording') {
      stopRecording('track-ended');
      return;
    }

    if (appView.state !== 'setup' && appView.state !== 'error') {
      dispatch({
        type: 'FAIL',
        message: `The selected ${endedTrack === 'video' ? 'camera' : 'microphone'} stopped unexpectedly.`
      });
    }
  }, [appView.state, endedTrack, stopRecording]);

  const handleEndComplete = useCallback((): void => {
    dispatch({ type: 'END_COMPLETE' });
  }, []);
  const endRemainingSeconds = useCountdown(
    appView.state === 'end' ? END_SCREEN_DURATION_SECONDS : 0,
    handleEndComplete
  );

  useEffect(() => {
    return window.booth.onExitKioskRequested(() => {
      if (appView.state === 'recording') {
        stopRecording('organiser-exit');
      }

      dispatch({ type: 'RETURN_TO_SETUP' });
    });
  }, [appView.state, stopRecording]);

  if (!settings) {
    return (
      <LoadingScreen
        message={settingsError ?? 'Loading settings'}
        isError={settingsError !== null}
      />
    );
  }

  if (appView.state === 'setup') {
    return (
      <SetupScreen
        settings={settings}
        videoDevices={mediaDevices.videoDevices}
        audioDevices={mediaDevices.audioDevices}
        videoStream={streams.videoStream}
        audioLevel={audioLevel}
        videoDetails={streams.videoDetails}
        isLoadingDevices={mediaDevices.isLoading}
        isLoadingStreams={streams.isLoading}
        technicalError={
          settingsError ?? organiserError ?? mediaDevices.error ?? streams.error
        }
        onVideoDeviceChange={(deviceId) => {
          void handleSettingChange('videoDeviceId', deviceId);
        }}
        onAudioDeviceChange={(deviceId) => {
          void handleSettingChange('audioDeviceId', deviceId);
        }}
        onSettingChange={handleSettingChange}
        onChooseOutputDirectory={() => {
          void handleChooseOutputDirectory();
        }}
        onRefreshDevices={mediaDevices.refresh}
        onStartBooth={() => {
          void handleStartBooth();
        }}
      />
    );
  }

  if (appView.state === 'idle') {
    return (
      <IdleScreen
        maximumDurationSeconds={settings.maximumDurationSeconds}
        onStart={() => dispatch({ type: 'BEGIN_SESSION' })}
      />
    );
  }

  if (appView.state === 'ready') {
    return (
      <ReadyScreen
        videoStream={streams.videoStream}
        audioLevel={audioLevel}
        onStartRecording={handleStartRecording}
      />
    );
  }

  if (appView.state === 'recording') {
    return (
      <RecordingScreen
        videoStream={streams.videoStream}
        audioLevel={audioLevel}
        remainingSeconds={remainingSeconds}
        onStop={() => stopRecording('manual')}
      />
    );
  }

  if (appView.state === 'end') {
    return <EndScreen remainingSeconds={endRemainingSeconds} />;
  }

  return <ErrorScreen />;
}
