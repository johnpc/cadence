/**
 * The CadenceConfig plugin's per-user bookshelf (`/Cadence/Books/Shelf`), as
 * typed fetchers. "Cadence" is every audiobook on the server; "your bookshelf"
 * is the ones THIS user added. The plugin scopes every call to the signed-in
 * user from the token — there is no userId on the wire. A book is keyed by its
 * first part's item id (`Book.id`). Wire shapes are the plugin's (PascalCase).
 */
import { request } from '../../lib/jellyfinFetch';

/** One shelved book as the plugin returns it. */
export interface ShelfRecord {
  ItemId: string;
  AddedAt: string;
}

/** Book id → when it was added (ISO-8601). The client's whole view of the shelf. */
export type Shelf = Readonly<Record<string, string>>;

/** A book the user asked Cadence to add that has not arrived yet — the plugin
 * puts it on their bookshelf the moment it lands in the library. */
export interface PendingBook {
  Title: string;
  Author: string | null;
  RequestedAt: string;
}

/** What `GET /Cadence/Books/Shelf` says: the shelf, and the requests still on their way. */
export interface ShelfData {
  shelf: Shelf;
  pending: PendingBook[];
}

/** A shelf with nothing on it and nothing on the way. */
export const EMPTY_SHELF: ShelfData = { shelf: {}, pending: [] };

/** Fold the plugin's list into a lookup by book id. */
export function indexShelf(records: readonly ShelfRecord[]): Shelf {
  const out: Record<string, string> = {};
  for (const r of records) out[r.ItemId] = r.AddedAt;
  return out;
}

/** Everything on the signed-in user's bookshelf, plus their pending requests. */
export async function getShelf(): Promise<ShelfData> {
  const res = await request<{ Books?: ShelfRecord[]; Pending?: PendingBook[] }>(
    '/Cadence/Books/Shelf',
  );
  return { shelf: indexShelf(res.Books ?? []), pending: res.Pending ?? [] };
}

/** Withdraw a request (the book will not be shelved when it arrives; the
 * download itself is not cancelled). A no-op server-side when absent. */
export async function removePendingRequest(title: string, author: string | null): Promise<void> {
  const q = new URLSearchParams({ title });
  if (author) q.set('author', author);
  await request(`/Cadence/Books/Shelf/Pending?${q.toString()}`, { method: 'DELETE' });
}

/** Put a book on the user's bookshelf (a no-op server-side when already there). */
export async function addToShelf(bookId: string): Promise<void> {
  await request(`/Cadence/Books/${encodeURIComponent(bookId)}/Shelf`, { method: 'PUT' });
}

/** Take a book off the user's bookshelf (a no-op server-side when absent). */
export async function removeFromShelf(bookId: string): Promise<void> {
  await request(`/Cadence/Books/${encodeURIComponent(bookId)}/Shelf`, { method: 'DELETE' });
}

/** Put many books on the shelf in one write (the one-time seeding from past
 * listening); returns the whole shelf as now stored. */
export async function addManyToShelf(bookIds: readonly string[]): Promise<Shelf> {
  const res = await request<{ Books?: ShelfRecord[] }>('/Cadence/Books/Shelf', {
    method: 'POST',
    body: { ItemIds: bookIds },
  });
  return indexShelf(res.Books ?? []);
}
