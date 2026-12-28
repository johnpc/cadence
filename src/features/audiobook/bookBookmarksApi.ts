/**
 * The CadenceConfig plugin's per-user audiobook bookmarks
 * (`/Cadence/Books/{itemId}/Bookmarks`), as typed fetchers. Jellyfin has no
 * per-user annotation store, so the plugin keeps them server-side, scoped to
 * the signed-in user — there is no userId on the wire. A book is keyed by its
 * first part's item id (`Book.id`); each bookmark also names the part that was
 * playing and the position inside it. Wire shapes are the plugin's (PascalCase).
 *
 * Orphans: if a book is re-tagged or re-grouped so its first part changes, its
 * bookmarks stay filed under the OLD first-part id and no longer show on the
 * book — Jellyfin item ids are the only stable key we have. Likewise a bookmark
 * whose part file was removed is kept but cannot be jumped to (jumpToBookmark
 * says so). Neither is auto-migrated; both are rare and visible, not silent.
 */
import { request } from '../../lib/jellyfinFetch';

/** One stored bookmark as the plugin returns it. */
export interface BookmarkRecord {
  Id: string;
  ItemId: string;
  PartId: string;
  /** Seconds into the part that was playing. */
  PositionSeconds: number;
  /** Seconds into the whole book — what the list is ordered by. */
  GlobalSeconds: number;
  /** The chapter (or part) label at that moment, when the client knew it. */
  Chapter: string | null;
  Note: string | null;
  CreatedAt: string;
}

/** What marking a moment sends: where it is, and what it was called. */
export interface NewBookmark {
  PartId: string;
  PositionSeconds: number;
  GlobalSeconds: number;
  Chapter: string | null;
  Note?: string | null;
}

const base = (bookId: string) => `/Cadence/Books/${encodeURIComponent(bookId)}/Bookmarks`;

/** The signed-in user's bookmarks in one book, earliest moment first. */
export async function getBookBookmarks(bookId: string): Promise<BookmarkRecord[]> {
  const res = await request<{ Bookmarks?: BookmarkRecord[] }>(base(bookId));
  return res.Bookmarks ?? [];
}

/** Mark a moment; resolves to the stored record (with the server's id). */
export function postBookBookmark(bookId: string, body: NewBookmark): Promise<BookmarkRecord> {
  return request<BookmarkRecord>(base(bookId), { method: 'POST', body });
}

/** Replace a bookmark's note (blank clears it); resolves to the record as now stored. */
export function patchBookmarkNote(
  bookId: string,
  id: string,
  note: string,
): Promise<BookmarkRecord> {
  return request<BookmarkRecord>(`${base(bookId)}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { Note: note },
  });
}

/** Remove a bookmark (a no-op server-side when already gone). */
export async function deleteBookBookmark(bookId: string, id: string): Promise<void> {
  await request(`${base(bookId)}/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
