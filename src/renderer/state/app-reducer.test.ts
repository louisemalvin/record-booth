import { describe, expect, it } from 'vitest';
import { appReducer, initialAppViewState } from './app-reducer';

describe('app reducer', () => {
  it('models the normal guest flow', () => {
    const idle = appReducer(initialAppViewState, { type: 'START_BOOTH' });
    const ready = appReducer(idle, { type: 'BEGIN_SESSION' });
    const recording = appReducer(ready, { type: 'START_RECORDING' });
    const end = appReducer(recording, { type: 'STOP_RECORDING' });
    const nextIdle = appReducer(end, { type: 'END_COMPLETE' });

    expect([idle.state, ready.state, recording.state, end.state, nextIdle.state]).toEqual([
      'idle',
      'ready',
      'recording',
      'end',
      'idle'
    ]);
  });

  it('cancels a ready session back to idle', () => {
    const ready = appReducer(
      appReducer(initialAppViewState, { type: 'START_BOOTH' }),
      { type: 'BEGIN_SESSION' }
    );

    expect(appReducer(ready, { type: 'CANCEL_SESSION' }).state).toBe('idle');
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
});
