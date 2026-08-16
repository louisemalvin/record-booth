import { act, create } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  RECORDING_START_COUNTDOWN_GO_HOLD_MS,
  RECORDING_START_COUNTDOWN_STEP_MS,
} from '../recording-start-countdown';
import { RecordingStartCountdown } from './RecordingStartCountdown';

function currentLabel(renderer: ReturnType<typeof create>): string {
  return renderer.root.findByType('strong').children.join('');
}

describe('RecordingStartCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('window', { setTimeout, clearTimeout });
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows Ready, the countdown, and Go before completing once', async () => {
    const onComplete = vi.fn();
    let renderer!: ReturnType<typeof create>;

    await act(async () => {
      renderer = create(<RecordingStartCountdown onComplete={onComplete} />);
    });

    expect(currentLabel(renderer)).toBe('Ready?');

    for (const expectedLabel of ['3', '2', '1', 'Go!']) {
      await act(async () => {
        vi.advanceTimersByTime(RECORDING_START_COUNTDOWN_STEP_MS);
      });
      expect(currentLabel(renderer)).toBe(expectedLabel);
    }

    expect(onComplete).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(RECORDING_START_COUNTDOWN_GO_HOLD_MS - 1);
    });
    expect(onComplete).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);

    await act(async () => renderer.unmount());
  });
});
