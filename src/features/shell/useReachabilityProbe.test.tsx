import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/reachabilityProbe', () => ({ probeServer: vi.fn(() => Promise.resolve(true)) }));
import { probeServer } from '../../lib/reachabilityProbe';
import { PROBE_INTERVAL_MS, useReachabilityProbe } from './useReachabilityProbe';

describe('useReachabilityProbe', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('does nothing while disabled', () => {
    renderHook(() => useReachabilityProbe(false));
    vi.advanceTimersByTime(PROBE_INTERVAL_MS * 3);
    expect(probeServer).not.toHaveBeenCalled();
  });

  it('probes on the interval and when the app becomes visible, and stops when disabled', () => {
    const listeners = new Map<string, () => void>();
    const doc = {
      visibilityState: 'visible',
      addEventListener: (e: string, fn: () => void) => listeners.set(e, fn),
      removeEventListener: (e: string) => listeners.delete(e),
    } as unknown as Document;
    const { rerender } = renderHook(({ on }) => useReachabilityProbe(on, doc), {
      initialProps: { on: true },
    });
    vi.advanceTimersByTime(PROBE_INTERVAL_MS * 2);
    expect(probeServer).toHaveBeenCalledTimes(2);
    listeners.get('visibilitychange')?.();
    expect(probeServer).toHaveBeenCalledTimes(3);
    rerender({ on: false });
    vi.advanceTimersByTime(PROBE_INTERVAL_MS * 2);
    expect(probeServer).toHaveBeenCalledTimes(3);
    expect(listeners.size).toBe(0);
  });
});
