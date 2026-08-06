import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  type ReactElement
} from 'react';
import { flushSync } from 'react-dom';
import {
  DEFAULT_MICROPHONE_GAIN_DB,
  clampMaximumDuration,
  clampMicrophoneGainDb
} from '../shared/settings';
import type { AppSettings } from '../shared/types';
import { CameraSessionLayout } from './components/CameraSessionLayout';
import { EndScreen } from './components/EndScreen';
import { ErrorScreen } from './components/ErrorScreen';
import { IdleScreen } from './components/IdleScreen';
import { LoadingScreen } from './components/LoadingScreen';
import { ReadyScreen } from './components/ReadyScreen';
import { RecordingScreen } from './components/RecordingScreen';
import { SavingScreen } from './components/SavingScreen';
import { SetupScreen } from './components/SetupScreen';
import {
  decideCameraRecovery
} from './camera-recovery';
import { useAudioEngine } from './hooks/useAudioEngine';
import { useCountdown } from './hooks/useCountdown';
import { useMediaDevices } from './hooks/useMediaDevices';
import { useMediaStreams, type MediaTrackKind } from './hooks/useMediaStreams';
import { type StopReason, useRecorder } from './hooks/useRecorder';
import {
  drawRecordingPrompts,
  reshuffleRecordingPrompts
} from './recording-prompts';
import { appReducer, initialAppViewState } from './state/app-reducer';

const END_SCREEN_DURATION_SECONDS = 5;
const GUEST_SHUTTER_HALF_DURATION_MS = 300;

type SaveOutcome =
  | { status: 'saved'; filename: string }
  | { status: 'failed'; message: string };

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
  const [showSessionPrompts, setShowSessionPrompts] = useState(false);
  const [isRecoveringCamera, setIsRecoveringCamera] = useState(false);
  const [isVideoHealthy, setIsVideoHealthy] = useState(false);
  const [recordingInterrupted, setRecordingInterrupted] = useState(false);
  const [saveOutcome, setSaveOutcome] = useState<SaveOutcome | null>(null);
  const [lockedSessionPrompts, setLockedSessionPrompts] = useState<string[]>([]);
  const [sessionPrompts, setSessionPrompts] = useState<string[]>(() =>
    drawRecordingPrompts()
  );
  const guestTransitionSwitchTimer = useRef<number | null>(null);
  const guestTransitionFinishTimer = useRef<number | null>(null);
  const cameraRecoveryRetryTimer = useRef<number | null>(null);
  const cameraRecoveryAttempts = useRef<number[]>([]);
  const handledCameraError = useRef<string | null>(null);

  const runGuestTransition = useCallback(
    (update: () => void): void => {
      const reduceMotion =
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

      if (reduceMotion) {
        update();
        return;
      }

      const root = document.documentElement;

      if (root.dataset.guestTransition) {
        return;
      }

      root.dataset.guestTransition = 'closing';
      guestTransitionSwitchTimer.current = window.setTimeout(() => {
        flushSync(update);
        root.dataset.guestTransition = 'opening';
        guestTransitionSwitchTimer.current = null;

        guestTransitionFinishTimer.current = window.setTimeout(() => {
          delete root.dataset.guestTransition;
          guestTransitionFinishTimer.current = null;
        }, GUEST_SHUTTER_HALF_DURATION_MS);
      }, GUEST_SHUTTER_HALF_DURATION_MS);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (guestTransitionSwitchTimer.current !== null) {
        window.clearTimeout(guestTransitionSwitchTimer.current);
      }

      if (guestTransitionFinishTimer.current !== null) {
        window.clearTimeout(guestTransitionFinishTimer.current);
      }

      if (cameraRecoveryRetryTimer.current !== null) {
        window.clearTimeout(cameraRecoveryRetryTimer.current);
      }

      delete document.documentElement.dataset.guestTransition;
    };
  }, []);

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

    if (!hasLiveTrack(streams.videoStream, 'video') || !isVideoHealthy) {
      setSettingsError('The selected webcam has not reached a usable live frame rate.');
      return;
    }

    if (!hasLiveTrack(audioEngine.processedStream, 'audio') || !audioEngine.isReady) {
      setSettingsError('The selected microphone processor is not ready.');
      return;
    }

    try {
      const validation = await window.booth.validateOutputDirectory(settings.outputDirectory);

      if (!validation.valid) {
        setSettingsError(validation.error ?? 'The output directory could not be used.');
        return;
      }

      const retryResults = await window.booth.retryFailedRecordings(
        settings.outputDirectory
      );
      const failedRetry = retryResults.find((result) => !result.accepted);

      if (failedRetry) {
        setSettingsError(
          failedRetry.error ?? 'A retained recording could not be recovered.'
        );
        return;
      }

      await window.booth.saveSettings(settings);
      await window.booth.enterKiosk();
      dispatch({ type: 'START_BOOTH' });
    } catch (error) {
      setSettingsError(`Could not start the booth: ${describeError(error)}`);
    }
  }, [
    audioEngine.isReady,
    audioEngine.processedStream,
    isVideoHealthy,
    settings,
    streams.videoStream
  ]);

  const handleBeginSession = useCallback((): void => {
    runGuestTransition(() => {
      setShowSessionPrompts(false);
      setLockedSessionPrompts([]);
      setRecordingInterrupted(false);
      setSaveOutcome(null);
      dispatch({ type: 'BEGIN_SESSION' });
    });
  }, [runGuestTransition]);

  const handleShufflePrompts = useCallback((): void => {
    setSessionPrompts((currentPrompts) =>
      reshuffleRecordingPrompts(
        currentPrompts,
        lockedSessionPrompts,
        Math.random
      )
    );
  }, [lockedSessionPrompts]);

  const handleRefreshDevices = useCallback(async (): Promise<void> => {
    if (cameraRecoveryRetryTimer.current !== null) {
      window.clearTimeout(cameraRecoveryRetryTimer.current);
      cameraRecoveryRetryTimer.current = null;
    }

    cameraRecoveryAttempts.current = [];
    setOrganiserError(null);
    await mediaDevices.refresh();
    restartMediaStream('audio');
    setEndedTrack('video');
  }, [mediaDevices, restartMediaStream]);

  const handleRevealPrompts = useCallback((): void => {
    setSessionPrompts(drawRecordingPrompts());
    setLockedSessionPrompts([]);
    setShowSessionPrompts(true);
  }, []);

  const handleTogglePromptLock = useCallback((prompt: string): void => {
    setLockedSessionPrompts((current) =>
      current.includes(prompt)
        ? current.filter((candidate) => candidate !== prompt)
        : [...current, prompt]
    );
  }, []);

  const handleClosePrompts = useCallback((): void => {
    setShowSessionPrompts(false);
  }, []);

  const handleStopRequested = useCallback((reason: StopReason): void => {
    if (reason === 'organiser-exit') {
      return;
    }

    runGuestTransition(() => {
      dispatch({ type: 'STOP_RECORDING' });
    });
  }, [runGuestTransition]);

  const handleRecorderError = useCallback((message: string): void => {
    dispatch({ type: 'FAIL', message });
  }, []);

  const handleRecordingSaved = useCallback((filename: string): void => {
    setSaveOutcome({ status: 'saved', filename });
  }, []);

  const handleRecordingSaveError = useCallback((message: string): void => {
    setOrganiserError(message);
    setSaveOutcome({ status: 'failed', message });
  }, []);

  const recorder = useRecorder({
    videoStream: streams.videoStream,
    audioStream: audioEngine.processedStream,
    maximumDurationSeconds: settings?.maximumDurationSeconds ?? 120,
    onStopRequested: handleStopRequested,
    onError: handleRecorderError,
    onSaveError: handleRecordingSaveError,
    onSaved: handleRecordingSaved
  });
  const {
    start: startRecording,
    stop: stopRecording,
    remainingSeconds
  } = recorder;

  useEffect(() => {
    const isRecoveringCameraError =
      isRecoveringCamera && streams.error?.toLowerCase().includes('camera');

    if (
      streams.error &&
      !isRecoveringCameraError &&
      !['setup', 'recording', 'saving', 'error'].includes(appView.state)
    ) {
      dispatch({ type: 'FAIL', message: streams.error });
    }

    if (
      streams.error &&
      !isRecoveringCameraError &&
      ['recording', 'saving'].includes(appView.state)
    ) {
      setOrganiserError(streams.error);
    }
  }, [appView.state, isRecoveringCamera, streams.error]);

  useEffect(() => {
    if (!saveOutcome || appView.state !== 'saving') {
      return;
    }

    if (saveOutcome.status === 'saved') {
      dispatch({ type: 'SAVE_COMPLETE' });
    } else {
      dispatch({ type: 'SAVE_FAILED', message: saveOutcome.message });
    }

    setSaveOutcome(null);
  }, [appView.state, saveOutcome]);

  const handleStartRecording = useCallback((): void => {
    if (startRecording()) {
      setSaveOutcome(null);
      dispatch({ type: 'START_RECORDING' });
    }
  }, [startRecording]);

  const handleVideoChecking = useCallback((): void => {
    setIsVideoHealthy(false);
  }, []);

  const handleVideoHealthy = useCallback((): void => {
    if (cameraRecoveryRetryTimer.current !== null) {
      window.clearTimeout(cameraRecoveryRetryTimer.current);
      cameraRecoveryRetryTimer.current = null;
    }

    setIsRecoveringCamera(false);
    setIsVideoHealthy(true);
  }, []);

  const handleVideoStalled = useCallback((): void => {
    setIsVideoHealthy(false);
    setEndedTrack('video');
  }, []);

  useEffect(() => {
    const cameraError = streams.error?.toLowerCase().includes('camera')
      ? streams.error
      : null;

    if (!cameraError) {
      handledCameraError.current = null;
      return;
    }

    if (!isRecoveringCamera || handledCameraError.current === cameraError) {
      return;
    }

    handledCameraError.current = cameraError;
    setEndedTrack('video');
  }, [isRecoveringCamera, streams.error]);

  useEffect(() => {
    if (!endedTrack) {
      return;
    }

    setEndedTrack(null);

    if (appView.state === 'recording') {
      setRecordingInterrupted(true);
      stopRecording('track-ended');
    }

    if (endedTrack === 'audio') {
      restartMediaStream('audio');
      return;
    }

    const now = performance.now();
    const decision = decideCameraRecovery(cameraRecoveryAttempts.current, now);
    cameraRecoveryAttempts.current = decision.attempts;

    if (!decision.allowed) {
      if (decision.retryAfterMs > 0) {
        if (cameraRecoveryRetryTimer.current !== null) {
          window.clearTimeout(cameraRecoveryRetryTimer.current);
        }

        cameraRecoveryRetryTimer.current = window.setTimeout(() => {
          cameraRecoveryRetryTimer.current = null;
          setEndedTrack('video');
        }, decision.retryAfterMs);
        return;
      }

      setIsRecoveringCamera(false);
      const message =
        'The camera repeatedly stopped. Check its cable, then use Refresh devices to try again.';

      if (appView.state === 'setup') {
        setOrganiserError(message);
      } else {
        dispatch({ type: 'FAIL', message });
      }
      return;
    }

    setIsRecoveringCamera(true);
    restartMediaStream('video');
  }, [appView.state, endedTrack, restartMediaStream, stopRecording]);

  const handleEndComplete = useCallback((): void => {
    runGuestTransition(() => {
      dispatch({ type: 'END_COMPLETE' });
    });
  }, [runGuestTransition]);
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
        audioReading={audioEngine.reading}
        videoDetails={streams.videoDetails}
        isLoadingDevices={mediaDevices.isLoading}
        isLoadingStreams={
          streams.isLoading || !audioEngine.isReady || !isVideoHealthy
        }
        isRecoveringCamera={isRecoveringCamera}
        technicalError={
          settingsError ??
          organiserError ??
          mediaDevices.error ??
          streams.error ??
          audioEngine.error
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

  if (appView.state === 'idle') {
    return (
      <IdleScreen
        onStart={handleBeginSession}
      />
    );
  }

  if (appView.state === 'ready' || appView.state === 'recording') {
    const isRecording = appView.state === 'recording';

    return (
      <CameraSessionLayout
        videoStream={streams.videoStream}
        isRecoveringCamera={isRecoveringCamera}
        onVideoChecking={handleVideoChecking}
        onVideoHealthy={handleVideoHealthy}
        onVideoStalled={handleVideoStalled}
        controls={
          isRecording ? (
            <RecordingScreen
              audioReading={audioEngine.reading}
              prompts={showSessionPrompts ? sessionPrompts : []}
              remainingSeconds={remainingSeconds}
              onStop={() => stopRecording('manual')}
            />
          ) : (
            <ReadyScreen
              audioReading={audioEngine.reading}
              canStartRecording={
                !isRecoveringCamera &&
                isVideoHealthy &&
                hasLiveTrack(streams.videoStream, 'video') &&
                hasLiveTrack(audioEngine.processedStream, 'audio')
              }
              showPrompts={showSessionPrompts}
              prompts={sessionPrompts}
              lockedPrompts={lockedSessionPrompts}
              onRevealPrompts={handleRevealPrompts}
              onClosePrompts={handleClosePrompts}
              onStartRecording={handleStartRecording}
              onShufflePrompts={handleShufflePrompts}
              onTogglePromptLock={handleTogglePromptLock}
            />
          )
        }
      />
    );
  }

  if (appView.state === 'saving') {
    return <SavingScreen />;
  }

  if (appView.state === 'end') {
    return (
      <EndScreen
        remainingSeconds={endRemainingSeconds}
        interrupted={recordingInterrupted}
      />
    );
  }

  return <ErrorScreen />;
}
