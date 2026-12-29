import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const hydrated = vi.hoisted(() => ({ value: false }));
vi.mock('../../lib/pluginConfigHydration', () => ({
  usePluginConfigHydrated: () => hydrated.value,
}));
const enabled = vi.hoisted(() => ({ value: false, asked: [] as string[] }));
vi.mock('../../extensions/flags', () => ({
  isExtensionEnabled: (id: string) => {
    enabled.asked.push(id);
    return enabled.value;
  },
}));

import {
  discoverTab,
  latchDiscoverTab,
  resetDiscoverTabSession,
  useDiscoverTab,
} from './discoverTab';

describe('discoverTab', () => {
  beforeEach(() => {
    localStorage.clear();
    resetDiscoverTabSession();
    hydrated.value = false;
    enabled.value = false;
    enabled.asked = [];
  });
  afterEach(() => resetDiscoverTabSession());

  it('prefers the session latch over the remembered value', () => {
    expect(discoverTab(null, 'shown')).toBe('shown');
    expect(discoverTab('hidden', 'shown')).toBe('hidden');
  });

  it('latches only once the config has settled, and never changes after', () => {
    expect(latchDiscoverTab(false, () => true)).toBeNull();
    expect(latchDiscoverTab(true, () => true)).toBe('shown');
    expect(latchDiscoverTab(true, () => false)).toBe('shown');
  });

  it('starts from the last launch, then holds the settled answer for the session', () => {
    localStorage.setItem('cadence.shell.discoverTab', 'shown');
    const { result, rerender } = renderHook(() => useDiscoverTab());
    expect(result.current).toBe(true); // remembered, before hydration

    hydrated.value = true;
    enabled.value = false;
    rerender();
    expect(result.current).toBe(false); // settled answer wins…
    expect(localStorage.getItem('cadence.shell.discoverTab')).toBe('hidden'); // …and is remembered
    expect(enabled.asked).toContain('discover'); // the Discover flag, not Lidarr's alone
    expect(enabled.asked).toContain('bookDiscover'); // …or the books half on its own

    enabled.value = true; // a later flip within the session is ignored
    act(() => rerender());
    expect(result.current).toBe(false);
  });
});
