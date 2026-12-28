import { lazy, Suspense, useEffect, useState } from 'react';

const Player = lazy(() => import('./FullPlayer').then((m) => ({ default: m.FullPlayer })));

/**
 * The full-screen player, loaded the first time the mini-player is expanded.
 * Nothing on screen needs it before then — the mini-player carries play/pause,
 * skip and the seek bar — so its art, scrubbers, transport, sheets and CSS stay
 * out of the app entry chunk (50 kB gzipped budget, see .size-limit.json). The
 * latch keeps it mounted after the first open so the dismiss animation plays.
 */
export function LazyFullPlayer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [armed, setArmed] = useState(open);
  useEffect(() => {
    if (open) setArmed(true);
  }, [open]);
  if (!armed) return null;
  return (
    <Suspense fallback={null}>
      <Player open={open} onClose={onClose} />
    </Suspense>
  );
}
