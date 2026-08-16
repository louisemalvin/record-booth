import { useCallback, useEffect, useReducer, useRef, useState, type ReactElement } from 'react';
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
import { SessionRailControls } from './components/SessionRailControls';
import { SetupScreen } from './components/SetupScreen';
import { useAudioEngine } from './hooks/useAudioEngine';
import { useCountdown } from './hooks/useCountdown';
import { useMediaDevices } from './hooks/useMediaDevices';
import { useMediaStreams, type MediaTrackKind } from './hooks/useMediaStreams';
import { type StopReason, useRecorder } from './hooks/useRecorder';
import { appReducer, initialAppViewState } from './state/app-reducer';

const END_SCREEN_DURATION_SECONDS = 15;
const CRT_TRANSITION_HALF_DURATION_MS = 300;
const RECORDING_WRAP_HOLD_MS = 1_000;

type TrackIssueReason = 'disconnected' | 'stalled';

interface TrackIssue {
  kind: MediaTrackKind;
  reason: TrackIssueReason;
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function hasLiveTrack(stream: MediaStream | null, kind: 'video' | 'audio'): boolean {
  return Boolean(
    stream?.getTracks().some((track) => track.kind === kind && track.readyState === 'live')
  );
}

function recordingFailurePresentation(message: string): {
  heading: string;
  instruction: string;
} {
  const normalized = message.toLowerCase();

  if (normalized.includes('enospc') || normalized.includes('no space')) {
    return {
      heading: 'Storage is full',
      instruction: 'Restart the booth after freeing space.'
    };
  }

  if (
    normalized.includes('output directory') ||
    normalized.includes('eacces') ||
    normalized.includes('eperm') ||
    normalized.includes('enoent') ||
    normalized.includes('eio') ||
    normalized.includes('enotdir') ||
    normalized.includes('eisdir') ||
    normalized.includes('erofs') ||
    normalized.includes('read-only')
  ) {
    return {
      heading: 'Output folder unavailable',
      instruction: 'Restart the booth and check the selected folder.'
    };
  }

  return {
    heading: 'Recording failed',
    instruction: 'Restart the booth before recording another message.'
  };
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
  const [recoveryKind, setRecoveryKind] = useState<MediaTrackKind | null>(null);
  const [recoveryHeading, setRecoveryHeading] = useState<string | null>(null);
  const [recoveryInstruction, setRecoveryInstruction] = useState<string | null>(null);
  const [isVideoHealthy, setIsVideoHealthy] = useState(false);
  const [recordingInterrupted, setRecordingInterrupted] = useState(false);
  const guestTransitionSwitchTimer = useRef<number | null>(null);
  const guestTransitionFinishTimer = useRef<number | null>(null);
  const recoveryHoldTimer = useRef<number | null>(null);

  const isRecoveringCamera = recoveryKind === 'video';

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

      if (recoveryHoldTimer.current !== null) {
        window.clearTimeout(recoveryHoldTimer.current);
      }

      delete document.documentElement.dataset.crtTransition;
    };
  }, []);

  useEffect(() => {
    if (appView.state !== 'wrapping' || recoveryKind) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      runCrtTransition(() => {
        dispatch({ type: 'WRAP_COMPLETE' });
      });
    }, RECORDING_WRAP_HOLD_MS);

    return () => window.clearTimeout(timer);
  }, [appView.state, recoveryKind, runCrtTransition]);

  const [trackIssue, setTrackIssue] = useState<TrackIssue | null>(null);
  const handleTrackEndedWithState = useCallback((kind: MediaTrackKind): void => {
    setTrackIssue({ kind, reason: 'disconnected' });
  }, []);

  useEffect(() => {
    let mounted = true;

    void (async () => {
      let loadedSettings: AppSettings;

      try {
        loadedSettings = await window.booth.loadSettings();
      } catch (error) {
        if (mounted) {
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

        if (recovery.recoveredCount > 0 || recovery.deletedEmptyCount > 0) {
          const recoveredText = recovery.recoveredCount
            ? `${recovery.recoveredCount} incomplete recording${
                recovery.recoveredCount === 1 ? '' : 's'
              } preserved`
            : 'Empty recording files cleaned up';
          setRecoveryNotice(`${recoveredText}.`);
        }
      } catch (error) {
        if (mounted) {
          setRecoveryError(
            `An incomplete recording could not be recovered: ${describeError(error)}`
          );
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

  const outputDirectory = settings?.outputDirectory ?? '';

  useEffect(() => {
    if (!outputDirectory.trim()) {
      setIsOutputValid(false);
      return undefined;
    }

    let mounted = true;
    setIsOutputValid(false);
    setRecoveryError(null);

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
          setIsOutputValid(false);
          setOutputError(`The output directory could not be used: ${describeError(error)}`);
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

    if (recoveryError) {
      setSettingsError(recoveryError);
      return;
    }

    const exactVideoSelected =
      settings.videoDeviceId.length > 0 &&
      mediaDevices.videoDevices.some((device) => device.deviceId === settings.videoDeviceId);
    const exactAudioSelected =
      settings.audioDeviceId.length > 0 &&
      mediaDevices.audioDevices.some((device) => device.deviceId === settings.audioDeviceId);

    if (!exactVideoSelected || !exactAudioSelected) {
      setSettingsError('Select the exact camera and microphone before starting the booth.');
      return;
    }

    if (!hasLiveTrack(streams.videoStream, 'video') || !isVideoHealthy) {
      setSettingsError('The selected camera has not reached a usable live frame rate.');
      return;
    }

    if (!hasLiveTrack(audioEngine.processedStream, 'audio') || !audioEngine.isReady) {
      setSettingsError('The selected microphone processor is not ready.');
      return;
    }

    try {
      const recovery = await window.booth.recoverIncompleteRecordings();
      setRecoveryError(null);

      if (recovery.recoveredCount > 0 || recovery.deletedEmptyCount > 0) {
        const recoveredText = recovery.recoveredCount
          ? `${recovery.recoveredCount} incomplete recording${
              recovery.recoveredCount === 1 ? '' : 's'
            } preserved`
          : 'Empty recording files cleaned up';
        setRecoveryNotice(`${recoveredText}.`);
      } else {
        setRecoveryNotice(null);
      }

    } catch (error) {
      const message = `An incomplete recording could not be recovered: ${describeError(error)}`;
      setRecoveryError(message);
      setSettingsError(message);
      return;
    }

    try {
      const validation = await window.booth.validateOutputDirectory(settings.outputDirectory);

      if (!validation.valid) {
        setIsOutputValid(false);
        setOutputError(validation.error ?? 'The output directory could not be used.');
        setSettingsError(validation.error ?? 'The output directory could not be used.');
        return;
      }

      setIsOutputValid(true);
      setOutputError(null);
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
    mediaDevices.audioDevices,
    mediaDevices.videoDevices,
    recoveryError,
    settings,
    streams.videoStream
  ]);

  const exactVideoSelected =
    Boolean(settings?.videoDeviceId) &&
    mediaDevices.videoDevices.some((device) => device.deviceId === settings?.videoDeviceId);
  const exactAudioSelected =
    Boolean(settings?.audioDeviceId) &&
    mediaDevices.audioDevices.some((device) => device.deviceId === settings?.audioDeviceId);
  const canStartBooth =
    exactVideoSelected &&
    exactAudioSelected &&
    isOutputValid &&
    isVideoHealthy &&
    hasLiveTrack(streams.videoStream, 'video') &&
    audioEngine.isReady &&
    hasLiveTrack(audioEngine.processedStream, 'audio');

  const handleBeginSession = useCallback((): void => {
    runCrtTransition(() => {
      setRecordingInterrupted(false);
      dispatch({ type: 'BEGIN_SESSION' });
    });
  }, [runCrtTransition]);

  const handleRefreshDevices = useCallback(async (): Promise<void> => {
    if (recoveryHoldTimer.current !== null) {
      window.clearTimeout(recoveryHoldTimer.current);
      recoveryHoldTimer.current = null;
    }

    setOrganiserError(null);
    await mediaDevices.refresh();
    restartMediaStream('video');
    restartMediaStream('audio');
  }, [mediaDevices, restartMediaStream]);

  const handleStopRequested = useCallback((reason: StopReason): void => {
    if (appView.state !== 'recording') {
      return;
    }

    if (reason === 'track-ended') {
      setRecordingInterrupted(true);
    }

    dispatch({ type: 'STOP_RECORDING' });
  }, [appView.state]);

  const handleRecorderError = useCallback((message: string): void => {
    const presentation = recordingFailurePresentation(message);
    dispatch({ type: 'FAIL', message, ...presentation });
  }, []);

  const handleFinalizationError = useCallback((message: string): void => {
    const presentation = recordingFailurePresentation(message);
    dispatch({ type: 'FAIL', message, ...presentation });
  }, []);

  const recorder = useRecorder({
    videoStream: streams.videoStream,
    rawAudioStream: streams.audioStream,
    audioStream: audioEngine.processedStream,
    maximumDurationSeconds: settings?.maximumDurationSeconds ?? 120,
    onStopRequested: handleStopRequested,
    onTrackInterrupted: handleTrackEndedWithState,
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
    if (!streams.error) {
      return;
    }

    if (recoveryKind) {
      return;
    }

    if (appView.state === 'setup') {
      setOrganiserError(streams.error);
    } else {
      const isCameraError = streams.error.toLowerCase().includes('camera');
      setRecoveryKind(isCameraError ? 'video' : 'audio');
      setRecoveryHeading(isCameraError ? 'Camera disconnected' : 'Microphone disconnected');
      setRecoveryInstruction(
        isCameraError
          ? 'Reconnect the selected camera. The booth will resume automatically.'
          : 'Reconnect the selected microphone. The booth will resume automatically.'
      );
    }
  }, [appView.state, recoveryKind, streams.error]);

  useEffect(() => {
    if (!audioEngine.error || appView.state === 'setup' || appView.state === 'error') {
      return;
    }

    if (appView.state === 'recording') {
      stopRecording('track-ended');
    }

    const message = `Recording failed: ${audioEngine.error}`;
    const presentation = recordingFailurePresentation(message);
    dispatch({ type: 'FAIL', message, ...presentation });
  }, [appView.state, audioEngine.error, stopRecording]);

  const handleStartRecording = useCallback(async (): Promise<void> => {
    if (!audioEngine.isReady) {
      const message = 'Recording failed: the microphone processor is not ready.';
      dispatch({
        type: 'FAIL',
        message,
        ...recordingFailurePresentation(message)
      });
      return;
    }

    const started = await startRecording();

    if (started) {
      runCrtTransition(() => {
        dispatch({ type: 'START_RECORDING' });
      });
    }
  }, [audioEngine.isReady, runCrtTransition, startRecording]);

  const handleVideoChecking = useCallback((): void => {
    setIsVideoHealthy(false);
  }, []);

  const handleVideoHealthy = useCallback((): void => {
    setIsVideoHealthy(true);
  }, []);

  const handleVideoStalled = useCallback((): void => {
    setIsVideoHealthy(false);
    setRecoveryKind('video');
    setRecoveryHeading('Camera feed stopped');
    setRecoveryInstruction('Reconnect the selected camera. The booth will resume automatically.');
    setTrackIssue({ kind: 'video', reason: 'stalled' });
  }, []);

  useEffect(() => {
    if (!trackIssue) {
      return;
    }

    setTrackIssue(null);

    if (appView.state === 'recording') {
      setRecordingInterrupted(true);
      stopRecording('track-ended');
    }

    const { kind, reason } = trackIssue;
    setRecoveryKind(kind);
    setRecoveryHeading(
      reason === 'stalled'
        ? 'Camera feed stopped'
        : kind === 'video'
          ? 'Camera disconnected'
          : 'Microphone disconnected'
    );
    setRecoveryInstruction(
      reason === 'stalled' || kind === 'video'
        ? 'Reconnect the selected camera. The booth will resume automatically.'
        : 'Reconnect the selected microphone. The booth will resume automatically.'
    );
  }, [appView.state, stopRecording, trackIssue]);

  useEffect(() => {
    if (!recoveryKind || !settings) {
      return;
    }

    const exactCameraPresent = mediaDevices.videoDevices.some(
      (device) => device.deviceId === settings.videoDeviceId
    );
    const exactMicrophonePresent = mediaDevices.audioDevices.some(
      (device) => device.deviceId === settings.audioDeviceId
    );

    if (recoveryKind === 'video' && exactCameraPresent) {
      restartMediaStream('video');
    }

    if (recoveryKind === 'audio' && exactMicrophonePresent) {
      restartMediaStream('audio');
    }
  }, [
    mediaDevices.audioDevices,
    mediaDevices.videoDevices,
    recoveryKind,
    restartMediaStream,
    settings
  ]);

  useEffect(() => {
    if (!recoveryKind || !settings) {
      return undefined;
    }

    const exactDevicesPresent =
      mediaDevices.videoDevices.some((device) => device.deviceId === settings.videoDeviceId) &&
      mediaDevices.audioDevices.some((device) => device.deviceId === settings.audioDeviceId);
    const devicesHealthy =
      exactDevicesPresent &&
      isVideoHealthy &&
      hasLiveTrack(streams.videoStream, 'video') &&
      audioEngine.isReady &&
      hasLiveTrack(audioEngine.processedStream, 'audio');

    if (!devicesHealthy || finalizationState === 'pending') {
      if (recoveryHoldTimer.current !== null) {
        window.clearTimeout(recoveryHoldTimer.current);
        recoveryHoldTimer.current = null;
      }
      return undefined;
    }

    if (recoveryHoldTimer.current !== null) {
      return undefined;
    }

    recoveryHoldTimer.current = window.setTimeout(() => {
      recoveryHoldTimer.current = null;
      setRecoveryKind(null);
      setRecoveryHeading(null);
      setRecoveryInstruction(null);
      if (appView.state !== 'setup' && appView.state !== 'idle') {
        dispatch({ type: 'RETURN_TO_IDLE' });
      }
    }, 2_000);

    return () => {
      if (recoveryHoldTimer.current !== null) {
        window.clearTimeout(recoveryHoldTimer.current);
        recoveryHoldTimer.current = null;
      }
    };
  }, [
    appView.state,
    audioEngine.isReady,
    audioEngine.processedStream,
    finalizationState,
    isVideoHealthy,
    mediaDevices.audioDevices,
    mediaDevices.videoDevices,
    recoveryKind,
    settings,
    streams.videoStream
  ]);

  const handleEndComplete = useCallback((): void => {
    if (finalizationState === 'pending') {
      dispatch({
        type: 'FAIL',
        message: 'Recording could not be finalized before the ending countdown completed.',
        heading: 'Recording could not be finalized',
        instruction: 'Restart the booth before recording another message.'
      });
      return;
    }

    if (finalizationState === 'failed') {
      return;
    }

    runCrtTransition(() => {
      dispatch({ type: 'END_COMPLETE' });
    });
  }, [finalizationState, runCrtTransition]);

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
        technicalError={
          settingsError ??
          recoveryError ??
          outputError ??
          recoveryNotice ??
          (recoveryHeading && recoveryInstruction
            ? `${recoveryHeading}. ${recoveryInstruction}`
            : null) ??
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
    if (!recoveryKind) {
      return <IdleScreen onStart={handleBeginSession} />;
    }
  }

  if (
    recoveryKind &&
    ['idle', 'ready', 'recording', 'wrapping', 'end'].includes(appView.state)
  ) {
    return (
      <CameraSessionLayout
        videoStream={streams.videoStream}
        isRecoveringCamera={isRecoveringCamera}
        recoveryHeading={recoveryHeading}
        recoveryInstruction={recoveryInstruction}
        onVideoChecking={handleVideoChecking}
        onVideoHealthy={handleVideoHealthy}
        onVideoStalled={handleVideoStalled}
        controls={
          <section className="device-recovery-rail" aria-label="Device recovery">
            <strong>{recoveryHeading}</strong>
            <span>{recoveryInstruction}</span>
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
        isRecoveringCamera={isRecoveringCamera}
        recoveryHeading={recoveryHeading}
        recoveryInstruction={recoveryInstruction}
        isWrapping={isWrapping}
        onVideoChecking={handleVideoChecking}
        onVideoHealthy={handleVideoHealthy}
        onVideoStalled={handleVideoStalled}
        controls={
          <SessionRailControls
            mode={isRecording || isWrapping ? 'recording' : 'ready'}
            audioReading={audioEngine.reading}
            timeSeconds={isRecording || isWrapping ? remainingSeconds : settings.maximumDurationSeconds}
            actionLabel={isRecording || isWrapping ? 'Finish recording' : 'Start recording'}
            onAction={
              isRecording || isWrapping
                ? () => stopRecording('manual')
                : () => {
                    void handleStartRecording();
                  }
            }
            canActivate={
              !isWrapping &&
              (isRecording ||
                (!isRecoveringCamera &&
                  isVideoHealthy &&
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
      <EndScreen
        remainingSeconds={endRemainingSeconds}
        interrupted={recordingInterrupted}
        onReset={handleEndComplete}
      />
    );
  }

  return (
    <ErrorScreen
      heading={appView.errorHeading}
      instruction={appView.errorInstruction}
      detail={appView.errorMessage}
    />
  );
}
