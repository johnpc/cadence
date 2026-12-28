import type { PlayerProgress } from './engine/types';

/**
 * The playhead, readable at the moment of an action without subscribing to its
 * ticks. The scrubbers subscribe (usePlayerProgress) because they MOVE with the
 * position; a tap handler that only needs "where are we right now" — bookmark
 * this moment — reads it here instead, so a page full of rows never re-renders
 * several times a second. PlayerProvider registers the engine's store.
 */
let read: () => PlayerProgress = () => ({ position: 0, duration: 0, phase: 'pending' });

/** Wire the live reader (the engine's progress store). Returns an unregister. */
export function registerLiveProgress(reader: () => PlayerProgress): () => void {
  read = reader;
  return () => {
    read = () => ({ position: 0, duration: 0, phase: 'pending' });
  };
}

/** The playhead right now (position/duration in seconds). */
export function readLiveProgress(): PlayerProgress {
  return read();
}
