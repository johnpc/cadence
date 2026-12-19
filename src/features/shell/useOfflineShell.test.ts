import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { OFFLINE_SHELL_CLASS, useOfflineShell, useShellMode } from './useOfflineShell';
import { writeForceOffline } from '../settings/forceOfflineStore';

afterEach(() => {
  localStorage.clear();
  document.documentElement.className = '';
});

describe('useShellMode', () => {
  it('is streaming by default and offline once the preference is on', () => {
    const { result } = renderHook(() => useShellMode());
    expect(result.current).toBe('streaming');
    act(() => writeForceOffline(true));
    expect(result.current).toBe('offline');
  });
});

describe('useOfflineShell', () => {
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
