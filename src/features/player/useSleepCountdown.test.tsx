import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSleepCountdown } from './useSleepCountdown';
import type { SleepTimer } from './types';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-28T22:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('useSleepCountdown', () => {
  it('counts down once a second while a timer runs, and stops at off', () => {
    const timer: SleepTimer = { kind: 'minutes', endsAt: Date.now() + 10_000 };
    const { result, rerender } = renderHook<number, { t: SleepTimer }>(
      ({ t }) => useSleepCountdown(t),
      { initialProps: { t: timer } },
    );
    expect(result.current).toBe(10_000);
    act(() => vi.advanceTimersByTime(3_000));
    expect(result.current).toBe(7_000);
    rerender({ t: { kind: 'off' } });
    expect(result.current).toBe(0);
    act(() => vi.advanceTimersByTime(3_000));
    expect(result.current).toBe(0);
  });
});
