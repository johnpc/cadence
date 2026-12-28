import { lazy, Suspense } from 'react';

// Fetched the moment this module loads — i.e. at app start, while the network
// is there — not when the first track plays: a downloaded track must play, and
// open its player, with no network at all, and a chunk never loaded cannot be
// fetched once offline (the dev server and the simulator have no service-worker
// precache; built apps do). Playback itself is in the entry; this is only the
// player's surface.
const chunk = import('./FullPlayer');
const Player = lazy(() => chunk.then((m) => ({ default: m.FullPlayer })));

/**
 * The full-screen player, in its own chunk, so the whole player surface (art,
 * scrubber, transport, volume, footer, sleep timer) stays out of the app entry
 * chunk (50 kB gzipped budget, .size-limit.json). The mini-player mounts it
 * closed the moment a track loads; the chunk is already here (see above), so
 * opening is instant. Nothing renders until it lands.
 */
export function LazyFullPlayer({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Suspense fallback={null}>
      <Player open={open} onClose={onClose} />
    </Suspense>
  );
}
