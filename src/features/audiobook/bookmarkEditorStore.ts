import { createStore } from '../../lib/store';
import type { BookmarkRecord } from './bookBookmarksApi';

/** The one note editor the app can have open: which bookmark, in which book.
 * Set by "Add note" on the bookmark toast or "Edit note" in a book's list; the
 * editor host (mounted once in the shell) renders it and clears it on close. */
export interface BookmarkEdit {
  bookId: string;
  bookmark: BookmarkRecord;
}

export const bookmarkEditorStore = createStore<BookmarkEdit | null>(null);
