/**
 * Played-flag mutations — how a book is marked finished (every part played) or
 * unfinished. Jellyfin 12 keeps only the user-scoped `/UserPlayedItems` route
 * (the legacy `/Users/{userId}/PlayedItems` is gone), with the user as a query
 * parameter. Marking played also resets the saved resume position server-side.
 */
import { request } from './jellyfinFetch';
import { getSession } from './sessionStore';

function playedPath(itemId: string, datePlayed?: string): string {
  const userId = getSession()?.userId ?? '';
  const params = new URLSearchParams({ userId });
  if (datePlayed) params.set('datePlayed', datePlayed);
  return `/UserPlayedItems/${itemId}?${params.toString()}`;
}

/** Mark one item as played (finished) for the user. `datePlayed` (an ISO
 * instant) sets WHEN — Jellyfin stores it as the item's LastPlayedDate, which
 * is the book's finish date in the reading log; omitted, the server stamps now. */
export async function markPlayed(itemId: string, datePlayed?: string): Promise<void> {
  await request(playedPath(itemId, datePlayed), { method: 'POST' });
}

/** Clear the played flag on one item for the user. */
export async function unmarkPlayed(itemId: string): Promise<void> {
  await request(playedPath(itemId), { method: 'DELETE' });
}
