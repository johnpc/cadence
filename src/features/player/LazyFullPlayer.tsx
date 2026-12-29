import { Component, lazy, Suspense, type ReactNode } from 'react';

// Fetched the moment this module loads — i.e. at app start, while the network
// is there — not when the first track plays: a downloaded track must play, and
// open its player, with no network at all, and a chunk never loaded cannot be
// fetched once offline (the dev server and the simulator have no service-worker
// precache; built apps do). Playback itself is in the entry; this is only the
// player's surface.
const chunk = import('./FullPlayer');
// A failed first fetch (a deploy rotated the hashed file name mid-load) gets one
// fresh try when the player is first rendered, instead of React.lazy caching
// the rejection for the rest of the session.
const Player = lazy(() =>
  chunk.catch(() => import('./FullPlayer')).then((m) => ({ default: m.FullPlayer })),
);

/** The player chunk could not be loaded (both the start-up fetch and the one
 * retry failed): the mini-player keeps working — playback lives in the entry —
 * and the full player is simply not there for the rest of this session (React
 * caches the failed import; a reload gets a fresh one). The boundary clears on
 * the next open so a transient render error does not stick either. */
export class PlayerChunkBoundary extends Component<
  { open: boolean; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  componentDidUpdate(prev: { open: boolean }): void {
    if (this.state.failed && this.props.open && !prev.open) this.setState({ failed: false });
  }
  render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * The full-screen player, in its own chunk, so the whole player surface (art,
 * scrubber, transport, volume, footer, sleep timer) stays out of the app entry
 * chunk (50 kB gzipped budget, .size-limit.json). The mini-player mounts it
 * closed the moment a track loads; the chunk is already here (see above), so
 * opening is instant. Nothing renders until it lands.
 */
export function LazyFullPlayer({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <PlayerChunkBoundary open={open}>
      <Suspense fallback={null}>
        <Player open={open} onClose={onClose} />
      </Suspense>
    </PlayerChunkBoundary>
  );
}
