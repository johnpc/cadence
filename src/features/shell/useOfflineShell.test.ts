import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const warm = vi.fn(() => Promise.resolve());
vi.mock('./warmOfflineShell', () => ({
  OFFLINE_SHELL_WARM_DELAY_MS: 2000,
  warmOfflineShell: () => warm(),
}));
import { OFFLINE_SHELL_CLASS, useOfflineShell, useShellMode } from './useOfflineShell';
import { writeForceOffline } from '../settings/forceOfflineStore';
import { markReachable, markUnreachable, __resetReachability } from '../../lib/reachabilityStore';

afterEach(() => {
  localStorage.clear();
  __resetReachability();
  document.documentElement.className = '';
});

describe('useShellMode', () => {
  it('is streaming by default and offline once the preference is on', () => {
    const { result } = renderHook(() => useShellMode());
    expect(result.current).toBe('streaming');
    act(() => writeForceOffline(true));
    expect(result.current).toBe('offline');
  });

  it('is offline while the server is unreachable, and streaming again once it answers', () => {
    const { result } = renderHook(() => useShellMode());
    act(() => markUnreachable());
    expect(result.current).toBe('offline');
    act(() => markReachable());
    expect(result.current).toBe('streaming');
  });
});

describe('useOfflineShell', () => {
  it('warms the offline shell chunks shortly after streaming starts, not while offline', () => {
    vi.useFakeTimers();
    warm.mockClear();
    writeForceOffline(true);
    const { unmount } = renderHook(() => useOfflineShell());
    vi.advanceTimersByTime(5000);
    expect(warm).not.toHaveBeenCalled();
    act(() => writeForceOffline(false));
    vi.advanceTimersByTime(1999);
    expect(warm).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(warm).toHaveBeenCalledTimes(1);
    unmount();
    vi.useRealTimers();
  });

  it('leaves the html class alone while streaming', () => {
    const { result } = renderHook(() => useOfflineShell());
    expect(result.current).toBe('streaming');
    expect(document.documentElement.classList.contains(OFFLINE_SHELL_CLASS)).toBe(false);
  });

  it('mirrors the offline shell onto <html> and cleans up on unmount', () => {
    const { result, unmount } = renderHook(() => useOfflineShell());
    act(() => writeForceOffline(true));
    expect(result.current).toBe('offline');
    expect(document.documentElement.classList.contains(OFFLINE_SHELL_CLASS)).toBe(true);
    act(() => writeForceOffline(false));
    expect(document.documentElement.classList.contains(OFFLINE_SHELL_CLASS)).toBe(false);
    act(() => writeForceOffline(true));
    unmount();
    expect(document.documentElement.classList.contains(OFFLINE_SHELL_CLASS)).toBe(false);
  });
});
