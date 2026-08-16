import { describe, expect, it } from 'vitest';
import { appReducer, initialAppViewState } from './app-reducer';

describe('app reducer', () => {
  it('models the normal guest flow without a blocking saving state', () => {
    const idle = appReducer(initialAppViewState, { type: 'START_BOOTH' });
    const ready = appReducer(idle, { type: 'BEGIN_SESSION' });
    const recording = appReducer(ready, { type: 'START_RECORDING' });
    const wrapping = appReducer(recording, { type: 'STOP_RECORDING' });
    const end = appReducer(wrapping, { type: 'WRAP_COMPLETE' });
    const nextIdle = appReducer(end, { type: 'END_COMPLETE' });

    expect([
      idle.state,
      ready.state,
      recording.state,
      wrapping.state,
      end.state,
      nextIdle.state
    ]).toEqual(['idle', 'ready', 'recording', 'wrapping', 'end', 'idle']);
  });

  it('returns to setup when the application is relaunched', () => {
    const recording = appReducer(
      appReducer(
        appReducer(initialAppViewState, { type: 'START_BOOTH' }),
        { type: 'BEGIN_SESSION' }
      ),
      { type: 'START_RECORDING' }
    );

    expect(appReducer(recording, { type: 'RETURN_TO_SETUP' })).toEqual(
      initialAppViewState
    );
  });

  it('retains mapped error presentation details', () => {
    expect(
      appReducer(initialAppViewState, {
        type: 'FAIL',
        message: 'ENOSPC: no space left on device',
        heading: 'Storage is full',
        instruction: 'Restart the booth after freeing space.'
      })
    ).toEqual({
      state: 'error',
      errorMessage: 'ENOSPC: no space left on device',
      errorHeading: 'Storage is full',
      errorInstruction: 'Restart the booth after freeing space.'
    });
  });
});
