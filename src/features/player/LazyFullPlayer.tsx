import { lazy, Suspense, useEffect, useState } from 'react';

const load = () => import('./FullPlayer');
const Player = lazy(() => load().then((m) => ({ default: m.FullPlayer })));

/** How long after launch to warm the full player's chunk, so the first tap on
 * the mini-bar opens instantly while launch itself stays lean. */
export const PREFETCH_DELAY_MS = 1500;

/**
 * The full-screen player, loaded on demand. It is the largest surface nothing
 * on screen needs at launch, so its code (art, scrubbers, transport, speed,
 * sheets) stays out of the app entry chunk (50 kB gzipped budget, see
 * .size-limit.json). Its chunk is prefetched shortly after launch, and the
 * latch keeps it mounted after the first open so the dismiss animation plays.
 */
export function LazyFullPlayer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [armed, setArmed] = useState(open);
  useEffect(() => {
    if (open) setArmed(true);
  }, [open]);
  useEffect(() => {
    const t = setTimeout(() => void load(), PREFETCH_DELAY_MS);
    return () => clearTimeout(t);
  }, []);
  if (!armed) return null;
  return (
    <Suspense fallback={null}>
      <Player open={open} onClose={onClose} />
    </Suspense>
  );
}
