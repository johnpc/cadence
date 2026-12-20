/**
 * Favorites written while a track is being REPORTED as playing.
 *
 * Jellyfin 12.4 snapshots an item's user data when a playback session reports
 * Start, and writes that snapshot back on every later Progress/Stopped report
 * for the item — so a favorite set in between is silently reverted at the next
 * 10 s tick (reproduced with plain curl; route-independent). The playback
 * reporting integration asks here after each report whether the item's
 * favorite was written since Start and, if so, writes it again; after Stopped
 * it sticks (a later write wins) and the entry is forgotten.
 */
const written = new Map<string, boolean>();

/** A favorite write for `id` just succeeded. */
export const noteFavoriteWritten = (id: string, liked: boolean): void => {
  written.set(id, liked);
};

/** The favorite state written for `id` since it was last forgotten, if any. */
export const favoriteWrittenFor = (id: string): boolean | undefined => written.get(id);

/** Stop re-asserting `id` (its reporting session ended, or just began). */
export const forgetFavoriteWritten = (id: string): void => {
  written.delete(id);
};

/** Test-only. */
export const __resetFavoriteGuard = (): void => written.clear();
