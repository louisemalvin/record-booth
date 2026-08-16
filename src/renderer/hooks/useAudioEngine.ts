import { useEffect, useState } from 'react';
import {
  analyseAudioSamples,
  EMPTY_AUDIO_LEVEL,
  type AudioLevelReading
} from '../audio-level';

interface AudioEngineState {
  processedStream: MediaStream | null;
  reading: AudioLevelReading;
  isReady: boolean;
  error: string | null;
}

const METER_INTERVAL_MS = 50;

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function dbToGain(db: number): number {
  return 10 ** (db / 20);
}

export function isAudioProcessingReady(
  sourceStream: MediaStream | null,
  processedStream: MediaStream | null,
  contextState: AudioContextState
): boolean {
  const sourceTrack = sourceStream?.getAudioTracks()[0];
  const processedTrack = processedStream?.getAudioTracks()[0];

  return (
    contextState === 'running' &&
    sourceTrack?.readyState === 'live' &&
    processedTrack?.readyState === 'live'
  );
}

export function audioProcessingError(
  sourceTrackState: MediaStreamTrackState,
  processedTrackState: MediaStreamTrackState,
  contextState: AudioContextState
): string | null {
  if (contextState === 'closed') {
    return 'The microphone processor closed unexpectedly.';
  }

  if (contextState !== 'running') {
    return 'The microphone processor is not ready.';
  }

  if (sourceTrackState !== 'live') {
    // The source stream owns exact-device recovery messaging.
    return null;
  }

  return processedTrackState === 'live'
    ? null
    : 'The processed microphone track stopped unexpectedly.';
}

export function useAudioEngine(
  sourceStream: MediaStream | null,
  gainDb: number
): AudioEngineState {
  const [state, setState] = useState<AudioEngineState>({
    processedStream: null,
    reading: EMPTY_AUDIO_LEVEL,
    isReady: false,
    error: null
  });

  useEffect(() => {
    if (!sourceStream) {
      setState({
        processedStream: null,
        reading: EMPTY_AUDIO_LEVEL,
        isReady: false,
        error: null
      });
      return undefined;
    }

    const sourceTrack = sourceStream.getAudioTracks()[0];

    if (!sourceTrack || sourceTrack.readyState !== 'live') {
      setState({
        processedStream: null,
        reading: EMPTY_AUDIO_LEVEL,
        isReady: false,
        error: 'The selected microphone did not provide a live audio track.'
      });
      return undefined;
    }

    let disposed = false;
    let meterTimer: number | null = null;

    try {
      const context = new AudioContext({ latencyHint: 'interactive' });
      const source = context.createMediaStreamSource(sourceStream);
      const highPass = context.createBiquadFilter();
      const compressor = context.createDynamicsCompressor();
      const gain = context.createGain();
      const analyser = context.createAnalyser();
      const destination = context.createMediaStreamDestination();
      const samples = new Float32Array(2048);

      highPass.type = 'highpass';
      highPass.frequency.value = 80;
      highPass.Q.value = 0.7;
      compressor.threshold.value = -18;
      compressor.knee.value = 12;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.25;
      gain.gain.value = dbToGain(gainDb);
      analyser.fftSize = samples.length;
      analyser.smoothingTimeConstant = 0.65;
      destination.channelCount = 1;
      destination.channelCountMode = 'explicit';

      source.connect(highPass);
      highPass.connect(gain);
      gain.connect(compressor);
      compressor.connect(analyser);
      compressor.connect(destination);

      const processedTrack = destination.stream.getAudioTracks()[0];

      if (!processedTrack) {
        throw new Error('The audio processor did not produce a recording track.');
      }

      const updateContextReadiness = (): void => {
        const isReady = isAudioProcessingReady(
          sourceStream,
          destination.stream,
          context.state
        );
        setState((current) => ({
          ...current,
          processedStream: destination.stream,
          isReady,
          error: audioProcessingError(sourceTrack.readyState, processedTrack.readyState, context.state)
        }));
      };

      setState({
        processedStream: destination.stream,
        reading: EMPTY_AUDIO_LEVEL,
        isReady: isAudioProcessingReady(sourceStream, destination.stream, context.state),
        error: audioProcessingError(sourceTrack.readyState, processedTrack.readyState, context.state)
      });

      const updateMeter = (): void => {
        analyser.getFloatTimeDomainData(samples);
        const reading = analyseAudioSamples(samples);
        setState((current) => ({ ...current, reading }));
      };

      meterTimer = window.setInterval(updateMeter, METER_INTERVAL_MS);
      updateMeter();

      const handleContextStateChange = (): void => {
        updateContextReadiness();
      };

      const handleSourceTrackEnded = (): void => {
        console.error('The selected microphone source track ended.');
        updateContextReadiness();
      };

      const handleProcessedTrackEnded = (): void => {
        console.error('The processed microphone track ended.');
        updateContextReadiness();
      };

      context.addEventListener('statechange', handleContextStateChange);
      sourceTrack.addEventListener('ended', handleSourceTrackEnded);
      processedTrack.addEventListener('ended', handleProcessedTrackEnded);

      const resumeContext = (): void => {
        if (context.state === 'running' || context.state === 'closed') {
          updateContextReadiness();
          return;
        }

        void context.resume().then(
          () => updateContextReadiness(),
          (resumeError: unknown) => {
            console.error('Could not resume microphone processing.', resumeError);
            if (!disposed) {
              setState((current) => ({
                ...current,
                isReady: false,
                error: `Could not resume microphone processing: ${describeError(resumeError)}`
              }));
            }
          }
        );
      };

      resumeContext();

      document.addEventListener('visibilitychange', resumeContext);
      window.addEventListener('pointerdown', resumeContext, { passive: true });

      return () => {
        disposed = true;

        if (meterTimer !== null) {
          window.clearInterval(meterTimer);
        }

        document.removeEventListener('visibilitychange', resumeContext);
        window.removeEventListener('pointerdown', resumeContext);
        context.removeEventListener('statechange', handleContextStateChange);
        sourceTrack.removeEventListener('ended', handleSourceTrackEnded);
        processedTrack.removeEventListener('ended', handleProcessedTrackEnded);
        source.disconnect();
        highPass.disconnect();
        compressor.disconnect();
        gain.disconnect();
        analyser.disconnect();
        processedTrack.stop();

        void context.close().catch((closeError: unknown) => {
          console.error('Could not close the microphone AudioContext.', closeError);
        });
      };
    } catch (error) {
      if (!disposed) {
        setState({
          processedStream: null,
          reading: EMPTY_AUDIO_LEVEL,
          isReady: false,
          error: `Could not start microphone processing: ${describeError(error)}`
        });
      }

      return undefined;
    }
  }, [gainDb, sourceStream]);

  return state;
}
