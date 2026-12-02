import { Capacitor } from '@capacitor/core';
import { createStoredValue } from '../../lib/store';

/** The native Cadence app ("Cadence – Music Player") on the App Store. */
export const APP_STORE_URL = 'https://apps.apple.com/us/app/cadence-music-player/id6789271372';

/**
 * Where the App Store banner stands, as ONE explicit state:
 * - `native`    — inside the Capacitor shell: the user already has the app.
 * - `dismissed` — closed once on this device; it never nags again.
 * - `shown`     — a web visit that has not dismissed it.
 */
export type AppStoreBannerState = 'native' | 'dismissed' | 'shown';

/** The dismissal, per device (localStorage). Only `true` is ever written. */
export const appStoreBannerDismissedStore = createStoredValue({
  key: 'cadence.appStoreBanner.dismissed',
  parse: (raw) => raw === 'true',
  serialize: (dismissed: boolean) => (dismissed ? 'true' : 'false'),
});

/** Pure: the platform and the stored dismissal decide the state. */
export function resolveAppStoreBanner(input: {
  native: boolean;
  dismissed: boolean;
}): AppStoreBannerState {
  if (input.native) return 'native';
  return input.dismissed ? 'dismissed' : 'shown';
}

/** True inside the iOS (or Android) Capacitor shell, false in any browser. */
export const isNativeShell = (): boolean => Capacitor.isNativePlatform();

export const dismissAppStoreBanner = (): void => appStoreBannerDismissedStore.set(true);
