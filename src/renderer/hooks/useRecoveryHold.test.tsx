import { act, create } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRecoveryHold } from './useRecoveryHold';

function HoldHarness({ eligible, onAdmitted }: { eligible: boolean; onAdmitted: () => void }): null {
  useRecoveryHold(eligible, onAdmitted);
  return null;
}

describe('useRecoveryHold', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('window', { setTimeout, clearTimeout });
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('resets the continuous two-second hold when health drops', async () => {
    const onAdmitted = vi.fn();
    let renderer!: ReturnType<typeof create>;

    await act(async () => {
      renderer = create(<HoldHarness eligible onAdmitted={onAdmitted} />);
    });
    await act(async () => {
      vi.advanceTimersByTime(1_500);
      renderer.update(<HoldHarness eligible={false} onAdmitted={onAdmitted} />);
    });
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    expect(onAdmitted).not.toHaveBeenCalled();

    await act(async () => {
      renderer.update(<HoldHarness eligible onAdmitted={onAdmitted} />);
    });
    await act(async () => {
      vi.advanceTimersByTime(1_999);
    });
    expect(onAdmitted).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(onAdmitted).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });
});
