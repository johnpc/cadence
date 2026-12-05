/**
 * Played-flag mutations — how a book is marked finished (every part played) or
 * unfinished. Jellyfin 12 keeps only the user-scoped `/UserPlayedItems` route
 * (the legacy `/Users/{userId}/PlayedItems` is gone), with the user as a query
 * parameter. Marking played also resets the saved resume position server-side.
 */
import { request } from './jellyfinFetch';
import { getSession } from './sessionStore';

function playedPath(itemId: string): string {
  const userId = getSession()?.userId ?? '';
  return `/UserPlayedItems/${itemId}?${new URLSearchParams({ userId }).toString()}`;
}

/** Mark one item as played (finished) for the user. */
export async function markPlayed(itemId: string): Promise<void> {
  await request(playedPath(itemId), { method: 'POST' });
}

/** Clear the played flag on one item for the user. */
export async function unmarkPlayed(itemId: string): Promise<void> {
  await request(playedPath(itemId), { method: 'DELETE' });
}
