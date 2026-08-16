import { useEffect, useRef, useState } from 'react';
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

export function useAudioEngine(
  sourceStream: MediaStream | null,
  gainDb: number
): AudioEngineState {
  const contextRef = useRef<AudioContext | null>(null);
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

      contextRef.current = context;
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
        setState((current) => ({
          ...current,
          processedStream: destination.stream,
          isReady: context.state === 'running',
          error:
            context.state === 'running'
              ? null
              : context.state === 'closed'
                ? 'The microphone processor closed unexpectedly.'
                : current.error
        }));
      };

      setState({
        processedStream: destination.stream,
        reading: EMPTY_AUDIO_LEVEL,
        isReady: context.state === 'running',
        error: null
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

      context.addEventListener('statechange', handleContextStateChange);

      const resumeContext = (): void => {
        if (context.state === 'running' || context.state === 'closed') {
          updateContextReadiness();
          return;
        }

        void context.resume().then(
          () => updateContextReadiness(),
          (resumeError: unknown) => {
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
        source.disconnect();
        highPass.disconnect();
        compressor.disconnect();
        gain.disconnect();
        analyser.disconnect();
        processedTrack.stop();

        if (contextRef.current === context) {
          contextRef.current = null;
        }

        void context.close().catch(() => undefined);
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
