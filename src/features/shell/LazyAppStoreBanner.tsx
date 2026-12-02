import { lazy, Suspense } from 'react';
import { Capacitor } from '@capacitor/core';

const Banner = lazy(() => import('./AppStoreBanner').then((m) => ({ default: m.AppStoreBanner })));

/**
 * The App Store banner, loaded only on the web: the native shell never fetches
 * the chunk (it already IS the app), and the entry bundle keeps only this check
 * (50 kB gzipped budget, see .size-limit.json) — Capacitor is already in the
 * entry, the banner's own state module is not. Dismissal is decided inside.
 */
export function LazyAppStoreBanner() {
  if (Capacitor.isNativePlatform()) return null;
  return (
    <Suspense fallback={null}>
      <Banner />
    </Suspense>
  );
}
