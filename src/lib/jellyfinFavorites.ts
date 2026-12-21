/**
 * Favorite (heart) mutations. Jellyfin's favorite endpoint is generic over item
 * type, so the same two calls favorite a track (liked songs), a playlist
 * (bubbles to the top of Your Library), an album, or an artist. Split from
 * jellyfinItems so that file stays under the line limit.
 *
 * Every successful write is noted in favoriteGuard: Jellyfin 12.4 reverts a
 * favorite set DURING a playback session at the next progress report (it
 * writes back the user data it snapshotted at Start), so the playback
 * reporting integration re-asserts it after each report. Uses the 10.10+
 * `/UserFavoriteItems/{id}` route (the `/Users/{userId}/…` form is legacy).
 */
import { request } from './jellyfinFetch';
import { getSession } from './sessionStore';
import { noteFavoriteWritten } from './favoriteGuard';

const path = (itemId: string): string =>
  `/UserFavoriteItems/${itemId}?userId=${encodeURIComponent(getSession()?.userId ?? '')}`;

/** Mark an item (track/playlist/album/artist) as a favorite for the user. */
export async function addFavorite(itemId: string): Promise<void> {
  await request(path(itemId), { method: 'POST' });
  noteFavoriteWritten(itemId, true);
}

/** Remove an item from the user's favorites. */
export async function removeFavorite(itemId: string): Promise<void> {
  await request(path(itemId), { method: 'DELETE' });
  noteFavoriteWritten(itemId, false);
}
