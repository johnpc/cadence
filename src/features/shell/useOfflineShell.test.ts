import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { OFFLINE_SHELL_CLASS, useOfflineShell } from './useOfflineShell';
import { writeForceOffline } from '../settings/forceOfflineStore';

afterEach(() => {
  localStorage.clear();
  document.documentElement.className = '';
});

describe('useOfflineShell', () => {
  it('is off by default and leaves the html class alone', () => {
    const { result } = renderHook(() => useOfflineShell());
    expect(result.current).toBe(false);
    expect(document.documentElement.classList.contains(OFFLINE_SHELL_CLASS)).toBe(false);
  });

  it('follows the Offline mode preference and mirrors it onto <html>', () => {
    const { result, unmount } = renderHook(() => useOfflineShell());
    act(() => writeForceOffline(true));
    expect(result.current).toBe(true);
    expect(document.documentElement.classList.contains(OFFLINE_SHELL_CLASS)).toBe(true);
    act(() => writeForceOffline(false));
    expect(document.documentElement.classList.contains(OFFLINE_SHELL_CLASS)).toBe(false);
    act(() => writeForceOffline(true));
    unmount();
    expect(document.documentElement.classList.contains(OFFLINE_SHELL_CLASS)).toBe(false);
  });
});
