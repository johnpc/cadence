import { afterEach, describe, expect, it, vi } from 'vitest';

const isNativePlatform = vi.hoisted(() => vi.fn(() => false));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform } }));

import {
  APP_STORE_URL,
  appStoreBannerDismissedStore,
  dismissAppStoreBanner,
  isNativeShell,
  resolveAppStoreBanner,
} from './appStoreBannerState';

afterEach(() => {
  localStorage.clear();
  isNativePlatform.mockReturnValue(false);
});

describe('resolveAppStoreBanner', () => {
  it('is hidden inside the native shell, dismissed or not', () => {
    expect(resolveAppStoreBanner({ native: true, dismissed: false })).toBe('native');
    expect(resolveAppStoreBanner({ native: true, dismissed: true })).toBe('native');
  });

  it('is hidden on the web once dismissed', () => {
    expect(resolveAppStoreBanner({ native: false, dismissed: true })).toBe('dismissed');
  });

  it('is shown on a first web visit', () => {
    expect(resolveAppStoreBanner({ native: false, dismissed: false })).toBe('shown');
  });
});

describe('dismissal persistence', () => {
  it('starts not dismissed with nothing stored', () => {
    expect(appStoreBannerDismissedStore.get()).toBe(false);
  });

  it('dismissing writes one localStorage key and reads back as dismissed', () => {
    dismissAppStoreBanner();
    expect(localStorage.getItem('cadence.appStoreBanner.dismissed')).toBe('true');
    expect(appStoreBannerDismissedStore.get()).toBe(true);
  });

  it('treats any other stored value as not dismissed', () => {
    localStorage.setItem('cadence.appStoreBanner.dismissed', 'junk');
    expect(appStoreBannerDismissedStore.get()).toBe(false);
  });
});

describe('isNativeShell', () => {
  it('mirrors Capacitor.isNativePlatform()', () => {
    expect(isNativeShell()).toBe(false);
    isNativePlatform.mockReturnValue(true);
    expect(isNativeShell()).toBe(true);
  });
});

it('links to the live App Store listing by its id', () => {
  expect(APP_STORE_URL).toBe('https://apps.apple.com/us/app/cadence-music-player/id6789271372');
});
