import { describe, expect, it } from 'vitest';
import { appReducer, initialAppViewState } from './app-reducer';

describe('app reducer', () => {
  it('models the normal guest flow', () => {
    const idle = appReducer(initialAppViewState, { type: 'START_BOOTH' });
    const ready = appReducer(idle, { type: 'BEGIN_SESSION' });
    const recording = appReducer(ready, { type: 'START_RECORDING' });
    const saving = appReducer(recording, { type: 'STOP_RECORDING' });
    const end = appReducer(saving, { type: 'SAVE_COMPLETE' });
    const nextIdle = appReducer(end, { type: 'END_COMPLETE' });

    expect([
      idle.state,
      ready.state,
      recording.state,
      saving.state,
      end.state,
      nextIdle.state
    ]).toEqual([
      'idle',
      'ready',
      'recording',
      'saving',
      'end',
      'idle'
    ]);
  });

  it('returns to setup for organiser control', () => {
    const recording = appReducer(
      appReducer(
        appReducer(initialAppViewState, { type: 'START_BOOTH' }),
        { type: 'BEGIN_SESSION' }
      ),
      { type: 'START_RECORDING' }
    );

    expect(appReducer(recording, { type: 'RETURN_TO_SETUP' }).state).toBe('setup');
  });

  it('shows a fatal state when durable saving fails', () => {
    const saving = appReducer(
      appReducer(
        appReducer(
          appReducer(initialAppViewState, { type: 'START_BOOTH' }),
          { type: 'BEGIN_SESSION' }
        ),
        { type: 'START_RECORDING' }
      ),
      { type: 'STOP_RECORDING' }
    );

    const failed = appReducer(saving, {
      type: 'SAVE_FAILED',
      message: 'Disk unavailable'
    });

    expect(failed).toEqual({ state: 'error', errorMessage: 'Disk unavailable' });
  });
});
