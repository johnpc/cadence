import { lazy, Suspense } from 'react';

const Player = lazy(() => import('./FullPlayer').then((m) => ({ default: m.FullPlayer })));

/**
 * The full-screen player, in its own chunk. The mini-player mounts it the moment
 * a track is loaded (closed), so the chunk is fetched long before anyone taps
 * the bar — opening is instant — while the whole player surface (art, scrubber,
 * transport, volume, footer, sleep timer) stays out of the app entry chunk
 * (50 kB gzipped budget, .size-limit.json). Nothing renders until it lands.
 * warmOfflineShell fetches this chunk shortly after sign-in, so a downloaded
 * track still gets its player with no network (the dev server and the simulator
 * have no service-worker precache).
 */
export function LazyFullPlayer({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Suspense fallback={null}>
      <Player open={open} onClose={onClose} />
    </Suspense>
  );
}
