import type { JellyfinItem } from '../../lib/jellyfinTypes';

/** The two kinds of thing the player plays. Each keeps its own playback speed:
 * a 1.5× audiobook habit must never speed up the next album. */
export type MediaKind = 'music' | 'audiobook';

export const MEDIA_KINDS: readonly MediaKind[] = ['music', 'audiobook'];

/** The kind of an item (Jellyfin `AudioBook` → audiobook; everything else,
 * including nothing loaded, is music). */
export function mediaKind(item: JellyfinItem | null | undefined): MediaKind {
  return item?.Type === 'AudioBook' ? 'audiobook' : 'music';
}
