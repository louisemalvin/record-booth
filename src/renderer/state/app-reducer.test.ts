import { describe, expect, it } from 'vitest';
import { appReducer, faultReasonFromMessage, initialAppViewState } from './app-reducer';

describe('app reducer lifecycle issue model', () => {
  it('models the normal guest flow and requires successful finalization before Idle', () => {
    const idle = appReducer(initialAppViewState, { type: 'START_BOOTH' });
    const ready = appReducer(idle, { type: 'BEGIN_SESSION' });
    const recording = appReducer(ready, { type: 'START_RECORDING' });
    const wrapping = appReducer(recording, { type: 'STOP_RECORDING' });
    const end = appReducer(wrapping, { type: 'WRAP_COMPLETE' });
    const pendingEnd = appReducer(end, { type: 'END_COMPLETE' });
    const finalized = appReducer(end, { type: 'FINALIZATION_SUCCEEDED' });
    const nextIdle = appReducer(finalized, { type: 'END_COMPLETE' });

    expect([idle.state, ready.state, recording.state, wrapping.state, end.state]).toEqual([
      'idle',
      'ready',
      'recording',
      'wrapping',
      'end'
    ]);
    expect(pendingEnd.state).toBe('error');
    expect(finalized.issue).toEqual({ kind: 'none', finalization: 'succeeded' });
    expect(nextIdle).toEqual({
      state: 'idle',
      issue: { kind: 'none', finalization: 'idle' }
    });
  });

  it('holds an interrupted recording in device recovery while finalization is pending', () => {
    const recording = {
      state: 'recording' as const,
      issue: { kind: 'none' as const, finalization: 'idle' as const }
    };
    const interrupted = appReducer(recording, {
      type: 'DEVICE_INTERRUPTED',
      device: 'audio',
      reason: 'disconnected'
    });

    expect(interrupted.issue).toEqual({
      kind: 'device',
      device: 'audio',
      reason: 'disconnected',
      finalization: 'pending'
    });
    expect(appReducer(interrupted, { type: 'RECOVERY_COMPLETED' })).toBe(interrupted);
  });

  it('returns to a fresh Idle state only after successful incomplete finalization', () => {
    const recording = {
      state: 'recording' as const,
      issue: { kind: 'none' as const, finalization: 'idle' as const }
    };
    const interrupted = appReducer(recording, {
      type: 'DEVICE_INTERRUPTED',
      device: 'video',
      reason: 'disconnected'
    });
    const wrapping = appReducer(interrupted, { type: 'STOP_RECORDING' });
    const finalized = appReducer(wrapping, { type: 'FINALIZATION_SUCCEEDED' });
    const nextIdle = appReducer(finalized, { type: 'RECOVERY_COMPLETED' });

    expect(finalized.issue).toMatchObject({ kind: 'device', finalization: 'succeeded' });
    expect(nextIdle).toEqual({
      state: 'idle',
      issue: { kind: 'none', finalization: 'idle' }
    });
  });

  it('lets a recording or finalization fault win over device recovery forever', () => {
    const recording = {
      state: 'recording' as const,
      issue: { kind: 'none' as const, finalization: 'idle' as const }
    };
    const interrupted = appReducer(recording, {
      type: 'DEVICE_INTERRUPTED',
      device: 'video',
      reason: 'disconnected'
    });
    const failed = appReducer(interrupted, {
      type: 'FAIL',
      message: 'ENOSPC: no space left on device',
      reason: 'storage-full'
    });
    const healthyAgain = appReducer(failed, {
      type: 'DEVICE_INTERRUPTED',
      device: 'video',
      reason: 'disconnected'
    });

    expect(failed.state).toBe('error');
    expect(failed.issue).toMatchObject({ kind: 'fault', reason: 'storage-full' });
    expect(healthyAgain).toBe(failed);
    expect(appReducer(failed, { type: 'RECOVERY_COMPLETED' })).toBe(failed);
  });

  it('clears healthy device recovery without leaving Setup', () => {
    const interrupted = appReducer(initialAppViewState, {
      type: 'DEVICE_INTERRUPTED',
      device: 'video',
      reason: 'stalled'
    });
    const recovered = appReducer(interrupted, { type: 'RECOVERY_COMPLETED' });

    expect(interrupted).toEqual({
      state: 'setup',
      issue: {
        kind: 'device',
        device: 'video',
        reason: 'stalled',
        finalization: 'succeeded'
      }
    });
    expect(recovered).toEqual(initialAppViewState);
  });

  it('derives concise fault presentation without storing duplicate copy', () => {
    const failed = appReducer(initialAppViewState, {
      type: 'FAIL',
      message: 'EACCES: permission denied',
      reason: 'output-unavailable'
    });

    expect(failed).toEqual({
      state: 'error',
      issue: {
        kind: 'fault',
        reason: 'output-unavailable',
        technicalMessage: 'EACCES: permission denied',
        finalization: 'failed'
      }
    });
  });

  it('maps storage and output errno families to their concise reasons', () => {
    expect(faultReasonFromMessage('ENOSPC: no space left on device')).toBe('storage-full');
    expect(faultReasonFromMessage('EACCES: permission denied')).toBe('output-unavailable');
    expect(faultReasonFromMessage('EROFS: read-only file system')).toBe('output-unavailable');
    expect(faultReasonFromMessage('ENOENT: no such file')).toBe('output-unavailable');
    expect(faultReasonFromMessage('EIO: input/output error')).toBe('output-unavailable');
    expect(faultReasonFromMessage('Recording could not be finalized before timeout')).toBe(
      'finalization-pending'
    );
  });
});
