import { describe, expect, it } from 'vitest';
import { audioProcessingError, isAudioProcessingReady } from './useAudioEngine';

function audioStream(readyState: MediaStreamTrackState): MediaStream {
  const track = { kind: 'audio', readyState } as MediaStreamTrack;
  return {
    getAudioTracks: () => [track]
  } as unknown as MediaStream;
}

describe('microphone processing readiness', () => {
  it('requires the exact raw source, processed destination, and running context', () => {
    expect(isAudioProcessingReady(audioStream('live'), audioStream('live'), 'running')).toBe(true);
    expect(isAudioProcessingReady(audioStream('ended'), audioStream('live'), 'running')).toBe(false);
    expect(isAudioProcessingReady(audioStream('live'), audioStream('ended'), 'running')).toBe(false);
    expect(isAudioProcessingReady(audioStream('live'), audioStream('live'), 'suspended')).toBe(false);
    expect(isAudioProcessingReady(audioStream('live'), audioStream('live'), 'closed')).toBe(false);
  });

  it('reports a failed processed track while leaving source disconnect copy to recovery', () => {
    expect(audioProcessingError('live', 'ended', 'running')).toBe(
      'The processed microphone track stopped unexpectedly.'
    );
    expect(audioProcessingError('ended', 'live', 'running')).toBeNull();
    expect(audioProcessingError('live', 'live', 'suspended')).toBe(
      'The microphone processor is not ready.'
    );
  });
});
