/**
 * The CadenceConfig plugin's per-user book ratings (`/Cadence/Books/*`), as
 * typed fetchers. Jellyfin itself has no per-user star rating (only a thumbs
 * up/down), so the plugin keeps them server-side, scoped to the signed-in user —
 * there is no userId on the wire. A book is keyed by its first part's item id,
 * which is also `Book.id`. Wire shapes are the plugin's (PascalCase).
 */
import { request } from '../../lib/jellyfinFetch';

/** One stored rating as the plugin returns it. */
export interface BookRatingRecord {
  ItemId: string;
  Rating: number;
  RatedAt: string;
}

/** A book id → its stars. The client's whole view of the user's ratings. */
export type BookRatings = Readonly<Record<string, number>>;

/** The lowest and highest star a book can get. */
export const MIN_STARS = 1;
export const MAX_STARS = 5;

/** Fold the plugin's list into a lookup by book id. */
export function indexRatings(records: readonly BookRatingRecord[]): BookRatings {
  const out: Record<string, number> = {};
  for (const r of records) out[r.ItemId] = r.Rating;
  return out;
}

/** Everything the signed-in user has rated. */
export async function getBookRatings(): Promise<BookRatings> {
  const res = await request<{ Ratings?: BookRatingRecord[] }>('/Cadence/Books/Ratings');
  return indexRatings(res.Ratings ?? []);
}

/** Set (or replace) the user's stars for a book. */
export async function putBookRating(bookId: string, stars: number): Promise<void> {
  await request(`/Cadence/Books/${encodeURIComponent(bookId)}/Rating`, {
    method: 'PUT',
    body: { Rating: stars },
  });
}

/** Clear the user's rating of a book (a no-op server-side when unrated). */
export async function deleteBookRating(bookId: string): Promise<void> {
  await request(`/Cadence/Books/${encodeURIComponent(bookId)}/Rating`, { method: 'DELETE' });
}
