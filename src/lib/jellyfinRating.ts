/**
 * Per-user like (thumbs-up) rating on an item — a second per-user flag beside
 * favorites. Cadence sets it on an audiobook's first part to mean "Want to
 * read"; clearing the rating removes the book from that shortlist.
 */
import { request } from './jellyfinFetch';
import { getSession } from './sessionStore';

function ratingPath(itemId: string, extra: Record<string, string> = {}): string {
  const userId = getSession()?.userId ?? '';
  return `/UserItems/${itemId}/Rating?${new URLSearchParams({ userId, ...extra }).toString()}`;
}

/** Give an item the user's thumbs-up. */
export async function likeItem(itemId: string): Promise<void> {
  await request(ratingPath(itemId, { likes: 'true' }), { method: 'POST' });
}

/** Clear the user's like/dislike on an item. */
export async function clearItemRating(itemId: string): Promise<void> {
  await request(ratingPath(itemId), { method: 'DELETE' });
}
