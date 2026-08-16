import { useCallback, useEffect, useReducer, useRef, useState, type ReactElement } from 'react';
import { flushSync } from 'react-dom';
import {
  DEFAULT_MICROPHONE_GAIN_DB,
  clampMaximumDuration,
  clampMicrophoneGainDb,
  isReservedAudioDeviceId
} from '../shared/settings';
import type { AppSettings } from '../shared/types';
import { CameraSessionLayout } from './components/CameraSessionLayout';
import { EndScreen } from './components/EndScreen';
import { ErrorScreen } from './components/ErrorScreen';
import { IdleScreen } from './components/IdleScreen';
import { LoadingScreen } from './components/LoadingScreen';
import { SessionRailControls } from './components/SessionRailControls';
import { SetupScreen } from './components/SetupScreen';
import { useAudioEngine } from './hooks/useAudioEngine';
import { useCountdown } from './hooks/useCountdown';
import { useMediaDevices } from './hooks/useMediaDevices';
import { useMediaStreams, type MediaTrackKind } from './hooks/useMediaStreams';
import { useRecoveryHold } from './hooks/useRecoveryHold';
import { useRecorder } from './hooks/useRecorder';
import {
  appReducer,
  deviceRecoveryPresentation,
  faultReasonFromMessage,
  initialAppViewState,
  type DeviceRecoveryState
} from './state/app-reducer';

const END_SCREEN_DURATION_SECONDS = 15;
const CRT_TRANSITION_HALF_DURATION_MS = 300;
const RECORDING_WRAP_HOLD_MS = 1_000;

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function hasLiveTrack(stream: MediaStream | null, kind: 'video' | 'audio'): boolean {
  return Boolean(
    stream?.getTracks().some((track) => track.kind === kind && track.readyState === 'live')
  );
}

function recoveryNoticeText(
  recoveredCount: number,
  deletedEmptyCount: number
): string | null {
  if (recoveredCount === 0 && deletedEmptyCount === 0) {
    return null;
  }

  const message = recoveredCount
    ? `${recoveredCount} incomplete recording${recoveredCount === 1 ? '' : 's'} preserved`
    : 'Empty recording files cleaned up';
  return `${message}.`;
}

function recoveryFailureText(error: unknown): string {
  const message = describeError(error);

  if (message.toLowerCase().includes('output folder unavailable')) {
    return message;
  }

  return `An incomplete recording could not be recovered: ${message}`;
}

export function App(): ReactElement {
  const [appView, dispatch] = useReducer(appReducer, initialAppViewState);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [organiserError, setOrganiserError] = useState<string | null>(null);
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [isOutputValid, setIsOutputValid] = useState(false);
  const [outputError, setOutputError] = useState<string | null>(null);
  const [isVideoHealthy, setIsVideoHealthy] = useState(false);
  const [isStartingRecording, setIsStartingRecording] = useState(false);
  const [recoveryHoldResetKey, setRecoveryHoldResetKey] = useState(0);
  const guestTransitionSwitchTimer = useRef<number | null>(null);
  const guestTransitionFinishTimer = useRef<number | null>(null);
  const deviceRecovery: DeviceRecoveryState | null =
    appView.issue.kind === 'device' ? appView.issue : null;
  const isRecoveringCamera = deviceRecovery?.device === 'video';
  const recoveryDevice = deviceRecovery?.device ?? null;
  const recoveryReason = deviceRecovery?.reason ?? null;
  const recoveryFinalization = deviceRecovery?.finalization ?? null;

  const runCrtTransition = useCallback((update: () => void): void => {
    const reduceMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    if (reduceMotion) {
      update();
      return;
    }

    const root = document.documentElement;

    if (root.dataset.crtTransition) {
      return;
    }

    root.dataset.crtTransition = 'closing';
    guestTransitionSwitchTimer.current = window.setTimeout(() => {
      flushSync(update);
      root.dataset.crtTransition = 'opening';
      guestTransitionSwitchTimer.current = null;

      guestTransitionFinishTimer.current = window.setTimeout(() => {
        delete root.dataset.crtTransition;
        guestTransitionFinishTimer.current = null;
      }, CRT_TRANSITION_HALF_DURATION_MS);
    }, CRT_TRANSITION_HALF_DURATION_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (guestTransitionSwitchTimer.current !== null) {
        window.clearTimeout(guestTransitionSwitchTimer.current);
      }

      if (guestTransitionFinishTimer.current !== null) {
        window.clearTimeout(guestTransitionFinishTimer.current);
      }

      delete document.documentElement.dataset.crtTransition;
    };
  }, []);

  useEffect(() => {
    if (appView.state !== 'wrapping' || deviceRecovery) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      runCrtTransition(() => {
        dispatch({ type: 'WRAP_COMPLETE' });
      });
    }, RECORDING_WRAP_HOLD_MS);

    return () => window.clearTimeout(timer);
  }, [appView.state, deviceRecovery, runCrtTransition]);

  const handleTrackEnded = useCallback((kind: MediaTrackKind): void => {
    dispatch({ type: 'DEVICE_INTERRUPTED', device: kind, reason: 'disconnected' });
  }, []);

  useEffect(() => {
    let mounted = true;

    void (async () => {
      let loadedSettings: AppSettings;

      try {
        loadedSettings = await window.booth.loadSettings();
      } catch (error) {
        if (mounted) {
          console.error('Could not load application settings.', error);
          setSettingsError(`Could not load settings: ${describeError(error)}`);
        }
        return;
      }

      if (!mounted) {
        return;
      }

      setSettings(loadedSettings);

      try {
        const recovery = await window.booth.recoverIncompleteRecordings();

        if (!mounted) {
          return;
        }

        setRecoveryNotice(recoveryNoticeText(recovery.recoveredCount, recovery.deletedEmptyCount));
      } catch (error) {
        if (mounted) {
          console.error('Could not recover incomplete recordings.', error);
          setRecoveryError(recoveryFailureText(error));
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const mediaDevices = useMediaDevices(settings !== null);

  const streams = useMediaStreams({
    enabled: settings !== null && mediaDevices.isReady,
    videoDeviceId: settings?.videoDeviceId ?? '',
    audioDeviceId: settings?.audioDeviceId ?? '',
    echoCancellation: settings?.echoCancellation ?? false,
    noiseSuppression: settings?.noiseSuppression ?? false,
    autoGainControl: settings?.autoGainControl ?? false,
    onTrackEnded: handleTrackEnded
  });
  const restartMediaStream = streams.restart;

  const audioEngine = useAudioEngine(
    streams.audioStream,
    settings?.microphoneGainDb ?? DEFAULT_MICROPHONE_GAIN_DB
  );

  const persistSettings = useCallback(async (nextSettings: AppSettings): Promise<void> => {
    setSettings(nextSettings);

    try {
      await window.booth.saveSettings(nextSettings);
      setSettingsError(null);
    } catch (error) {
      console.error('Could not save application settings.', error);
      setSettingsError(`Could not save application settings: ${describeError(error)}`);
    }
  }, []);

  const outputDirectory = settings?.outputDirectory ?? '';

  useEffect(() => {
    if (!outputDirectory.trim()) {
      setIsOutputValid(false);
      setOutputError(null);
      return undefined;
    }

    let mounted = true;
    setIsOutputValid(false);
    setOutputError(null);

    void window.booth
      .validateOutputDirectory(outputDirectory)
      .then((validation) => {
        if (!mounted) {
          return;
        }

        setIsOutputValid(validation.valid);
        setOutputError(validation.valid ? null : validation.error ?? null);
      })
      .catch((error: unknown) => {
        if (mounted) {
          console.error('Output directory validation IPC failed.', error);
          setIsOutputValid(false);
          setOutputError(`Output folder unavailable: ${describeError(error)}`);
        }
      });

    return () => {
      mounted = false;
    };
  }, [outputDirectory]);

  const handleSettingChange = useCallback(
    <K extends keyof AppSettings>(key: K, value: AppSettings[K]): void => {
      if (!settings) {
        return;
      }

      const nextValue =
        key === 'maximumDurationSeconds'
          ? clampMaximumDuration(Number(value))
          : key === 'microphoneGainDb'
            ? clampMicrophoneGainDb(Number(value))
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
        setRecoveryError(null);
        await persistSettings({ ...settings, outputDirectory: directory });
      }
    } catch (error) {
      console.error('Could not choose an output directory.', error);
      setSettingsError(`Could not choose an output directory: ${describeError(error)}`);
    }
  }, [persistSettings, settings]);

  const handleStartBooth = useCallback(async (): Promise<void> => {
    if (!settings) {
      return;
    }

    setSettingsError(null);
    setOrganiserError(null);

    const exactVideoSelected =
      settings.videoDeviceId.length > 0 &&
      mediaDevices.videoDevices.some((device) => device.deviceId === settings.videoDeviceId);
    const exactAudioSelected =
      settings.audioDeviceId.length > 0 &&
      !isReservedAudioDeviceId(settings.audioDeviceId) &&
      mediaDevices.audioDevices.some((device) => device.deviceId === settings.audioDeviceId);

    if (!exactVideoSelected || !exactAudioSelected) {
      setSettingsError('Select the exact camera and microphone before starting the booth.');
      return;
    }

    if (!hasLiveTrack(streams.videoStream, 'video') || !isVideoHealthy) {
      setSettingsError('The selected camera has not reached a usable live frame rate.');
      return;
    }

    if (!audioEngine.isReady || !hasLiveTrack(audioEngine.processedStream, 'audio')) {
      setSettingsError('The selected microphone processor is not ready.');
      return;
    }

    try {
      const validation = await window.booth.validateOutputDirectory(settings.outputDirectory);

      if (!validation.valid) {
        setIsOutputValid(false);
        setOutputError(validation.error ?? 'Output folder unavailable.');
        setSettingsError(validation.error ?? 'Output folder unavailable.');
        return;
      }

      setIsOutputValid(true);
      setOutputError(null);

      const recovery = await window.booth.recoverIncompleteRecordings();
      setRecoveryError(null);
      setRecoveryNotice(recoveryNoticeText(recovery.recoveredCount, recovery.deletedEmptyCount));

      await window.booth.saveSettings(settings);
      await window.booth.enterKiosk();
      dispatch({ type: 'START_BOOTH' });
    } catch (error) {
      const message = recoveryFailureText(error);
      console.error('Could not start the booth.', error);
      setSettingsError(message);
      if (message.toLowerCase().includes('incomplete recording')) {
        setRecoveryError(message);
      }
    }
  }, [
    audioEngine.isReady,
    audioEngine.processedStream,
    isVideoHealthy,
    mediaDevices.audioDevices,
    mediaDevices.videoDevices,
    settings,
    streams.videoStream
  ]);

  const exactVideoSelected =
    Boolean(settings?.videoDeviceId) &&
    mediaDevices.videoDevices.some((device) => device.deviceId === settings?.videoDeviceId);
  const exactAudioSelected =
    Boolean(settings?.audioDeviceId) &&
    !isReservedAudioDeviceId(settings?.audioDeviceId ?? '') &&
    mediaDevices.audioDevices.some((device) => device.deviceId === settings?.audioDeviceId);
  const canStartBooth =
    exactVideoSelected &&
    exactAudioSelected &&
    !deviceRecovery &&
    !settingsError &&
    !organiserError &&
    !recoveryError &&
    !outputError &&
    !mediaDevices.error &&
    !streams.error &&
    !audioEngine.error &&
    isOutputValid &&
    isVideoHealthy &&
    hasLiveTrack(streams.videoStream, 'video') &&
    audioEngine.isReady &&
    hasLiveTrack(audioEngine.processedStream, 'audio');

  const handleBeginSession = useCallback((): void => {
    runCrtTransition(() => {
      dispatch({ type: 'BEGIN_SESSION' });
    });
  }, [runCrtTransition]);

  const handleRefreshDevices = useCallback(async (): Promise<void> => {
    setOrganiserError(null);
    setRecoveryHoldResetKey((current) => current + 1);
    await mediaDevices.refresh();
    restartMediaStream('video');
    restartMediaStream('audio');
  }, [mediaDevices, restartMediaStream]);

  const handleStopRequested = useCallback((): void => {
    if (appView.state === 'recording') {
      dispatch({ type: 'STOP_RECORDING' });
    }
  }, [appView.state]);

  const handleRecorderError = useCallback((message: string): void => {
    dispatch({ type: 'FAIL', message, reason: faultReasonFromMessage(message) });
  }, []);

  const handleFinalizationError = useCallback((message: string): void => {
    dispatch({ type: 'FAIL', message, reason: faultReasonFromMessage(message) });
  }, []);

  const recorder = useRecorder({
    videoStream: streams.videoStream,
    rawAudioStream: streams.audioStream,
    audioStream: audioEngine.processedStream,
    maximumDurationSeconds: settings?.maximumDurationSeconds ?? 120,
    onStopRequested: handleStopRequested,
    onTrackInterrupted: handleTrackEnded,
    onError: handleRecorderError,
    onFinalizationError: handleFinalizationError
  });
  const {
    start: startRecording,
    stop: stopRecording,
    remainingSeconds,
    finalizationState
  } = recorder;

  useEffect(() => {
    if (appView.state === 'recording' && deviceRecovery) {
      stopRecording('track-ended');
    }
  }, [appView.state, deviceRecovery, stopRecording]);

  useEffect(() => {
    if (finalizationState === 'pending') {
      dispatch({ type: 'FINALIZATION_PENDING' });
    } else if (finalizationState === 'succeeded') {
      dispatch({ type: 'FINALIZATION_SUCCEEDED' });
    }
  }, [finalizationState]);

  useEffect(() => {
    if (!streams.error) {
      return;
    }

    if (appView.state === 'setup') {
      setOrganiserError(streams.error);
      return;
    }

    dispatch({
      type: 'DEVICE_INTERRUPTED',
      device: streams.error.toLowerCase().includes('camera') ? 'video' : 'audio',
      reason: 'disconnected'
    });
  }, [appView.state, streams.error]);

  useEffect(() => {
    if (appView.state === 'ready' && !deviceRecovery && !streams.error && !audioEngine.error) {
      return;
    }

    setIsStartingRecording(false);
  }, [appView.state, audioEngine.error, deviceRecovery, streams.error]);

  useEffect(() => {
    if (!audioEngine.error || appView.state === 'setup' || appView.state === 'error') {
      return;
    }

    if (appView.state === 'recording') {
      stopRecording('track-ended');
    }

    const message = `Recording failed: ${audioEngine.error}`;
    dispatch({ type: 'FAIL', message, reason: faultReasonFromMessage(message) });
  }, [appView.state, audioEngine.error, stopRecording]);

  const handleRecordingCountdownComplete = useCallback(async (): Promise<void> => {
    if (!isStartingRecording || appView.state !== 'ready') {
      return;
    }

    const started = await startRecording();
    setIsStartingRecording(false);

    if (started) {
      dispatch({ type: 'START_RECORDING' });
    }
  }, [appView.state, isStartingRecording, startRecording]);

  const handleStartRecording = useCallback((): void => {
    if (isStartingRecording) {
      return;
    }

    if (!audioEngine.isReady) {
      const message = 'Recording failed: the microphone processor is not ready.';
      dispatch({ type: 'FAIL', message, reason: faultReasonFromMessage(message) });
      return;
    }

    setIsStartingRecording(true);
  }, [audioEngine.isReady, isStartingRecording]);

  const handleVideoChecking = useCallback((): void => {
    setIsVideoHealthy(false);
  }, []);

  const handleVideoHealthy = useCallback((): void => {
    setIsVideoHealthy(true);
  }, []);

  const handleVideoStalled = useCallback((): void => {
    setIsVideoHealthy(false);
    dispatch({ type: 'DEVICE_INTERRUPTED', device: 'video', reason: 'stalled' });
  }, []);

  useEffect(() => {
    if (!recoveryDevice || !settings) {
      return;
    }

    const exactCameraPresent = mediaDevices.videoDevices.some(
      (device) => device.deviceId === settings.videoDeviceId
    );
    const exactMicrophonePresent = mediaDevices.audioDevices.some(
      (device) => device.deviceId === settings.audioDeviceId
    );

    if (recoveryDevice === 'video' && exactCameraPresent) {
      restartMediaStream('video');
    }

    if (recoveryDevice === 'audio' && exactMicrophonePresent) {
      restartMediaStream('audio');
    }
  }, [
    recoveryDevice,
    recoveryReason,
    mediaDevices.audioDevices,
    mediaDevices.videoDevices,
    restartMediaStream,
    settings
  ]);

  const exactDevicesPresent = Boolean(
    settings &&
      mediaDevices.videoDevices.some((device) => device.deviceId === settings.videoDeviceId) &&
      mediaDevices.audioDevices.some((device) => device.deviceId === settings.audioDeviceId)
  );
  const recoveryAdmissionEligible = Boolean(
    recoveryDevice &&
      appView.state !== 'error' &&
      recoveryFinalization === 'succeeded' &&
      exactDevicesPresent &&
      isVideoHealthy &&
      hasLiveTrack(streams.videoStream, 'video') &&
      audioEngine.isReady &&
      hasLiveTrack(audioEngine.processedStream, 'audio')
  );
  useRecoveryHold(
    recoveryAdmissionEligible,
    () => dispatch({ type: 'RECOVERY_COMPLETED' }),
    2_000,
    recoveryHoldResetKey
  );

  const handleEndComplete = useCallback((): void => {
    runCrtTransition(() => {
      dispatch({ type: 'END_COMPLETE' });
    });
  }, [runCrtTransition]);

  const endRemainingSeconds = useCountdown(
    appView.state === 'end' ? END_SCREEN_DURATION_SECONDS : 0,
    handleEndComplete
  );

  if (!settings) {
    return (
      <LoadingScreen
        message={settingsError ?? 'Loading settings'}
        isError={settingsError !== null}
      />
    );
  }

  if (appView.state === 'setup') {
    const deviceSetupError = deviceRecovery
      ? (() => {
          const copy = deviceRecoveryPresentation(deviceRecovery);
          return `${copy.heading}. ${copy.instruction}`;
        })()
      : null;
    const setupError =
      settingsError ??
      outputError ??
      organiserError ??
      mediaDevices.error ??
      streams.error ??
      audioEngine.error ??
      deviceSetupError ??
      recoveryError;

    return (
      <SetupScreen
        settings={settings}
        videoDevices={mediaDevices.videoDevices}
        audioDevices={mediaDevices.audioDevices}
        videoStream={streams.videoStream}
        audioReading={audioEngine.reading}
        videoDetails={streams.videoDetails}
        isLoadingDevices={mediaDevices.isLoading}
        isLoadingStreams={streams.isLoading || !audioEngine.isReady || !isVideoHealthy}
        canStart={canStartBooth}
        isRecoveringCamera={isRecoveringCamera}
        technicalError={setupError}
        recoveryNotice={recoveryNotice}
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
        onRefreshDevices={handleRefreshDevices}
        onVideoChecking={handleVideoChecking}
        onVideoHealthy={handleVideoHealthy}
        onVideoStalled={handleVideoStalled}
        onStartBooth={() => {
          void handleStartBooth();
        }}
      />
    );
  }

  if (appView.state === 'idle' && !deviceRecovery) {
    return <IdleScreen onStart={handleBeginSession} />;
  }

  if (
    deviceRecovery &&
    ['idle', 'ready', 'recording', 'wrapping', 'end'].includes(appView.state)
  ) {
    const recoveryCopy = deviceRecoveryPresentation(deviceRecovery);

    return (
      <CameraSessionLayout
        videoStream={streams.videoStream}
        recovery={deviceRecovery}
        onVideoChecking={handleVideoChecking}
        onVideoHealthy={handleVideoHealthy}
        onVideoStalled={handleVideoStalled}
        controls={
          <section className="device-recovery-rail" aria-label="Device recovery">
            <strong>{recoveryCopy.heading}</strong>
            <span>{recoveryCopy.instruction}</span>
          </section>
        }
      />
    );
  }

  if (
    appView.state === 'ready' ||
    appView.state === 'recording' ||
    appView.state === 'wrapping'
  ) {
    const isRecording = appView.state === 'recording';
    const isWrapping = appView.state === 'wrapping';

    return (
      <CameraSessionLayout
        videoStream={streams.videoStream}
        isWrapping={isWrapping}
        isStartingRecording={isStartingRecording && !isRecording && !isWrapping}
        onRecordingCountdownComplete={handleRecordingCountdownComplete}
        onVideoChecking={handleVideoChecking}
        onVideoHealthy={handleVideoHealthy}
        onVideoStalled={handleVideoStalled}
        controls={
          <SessionRailControls
            mode={isRecording || isWrapping ? 'recording' : 'ready'}
            audioReading={audioEngine.reading}
            timeSeconds={
              isRecording || isWrapping ? remainingSeconds : settings.maximumDurationSeconds
            }
            actionLabel={
              isRecording || isWrapping
                ? 'Finish recording'
                : isStartingRecording
                  ? 'Preparing recording'
                  : 'Start recording'
            }
            onAction={
              isRecording || isWrapping
                ? () => stopRecording('manual')
                : () => {
                    void handleStartRecording();
                  }
            }
            canActivate={
              !isWrapping &&
              !isStartingRecording &&
              (isRecording ||
                (isVideoHealthy &&
                  hasLiveTrack(streams.videoStream, 'video') &&
                  hasLiveTrack(audioEngine.processedStream, 'audio') &&
                  audioEngine.isReady))
            }
          />
        }
      />
    );
  }

  if (appView.state === 'end') {
    return (
      <EndScreen remainingSeconds={endRemainingSeconds} onReset={handleEndComplete} />
    );
  }

  return (
    <ErrorScreen
      reason={appView.issue.kind === 'fault' ? appView.issue.reason : 'recording-failed'}
    />
  );
}
