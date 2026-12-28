import { useMemo } from 'react';
import { usePlayer } from '../player/usePlayer';
import { usePlayerProgress } from '../player/PlayerProgressContext';
import { useToast } from '../toast/useToast';
import { tap } from '../../lib/haptics';
import { bookmarkEditorStore } from './bookmarkEditorStore';
import { bookmarkedMessage } from './bookmarkText';
import { bookParts } from './bookPosition';
import { captureBookmark } from './captureBookmark';
import { isAudiobook } from './isAudiobook';
import { useBookBookmarksEnabled, useBookmarkMutations } from './useBookBookmarks';
import { useBookProgress } from './useBookProgress';

/**
 * "Bookmark this moment" for whatever audiobook is playing: ONE tap saves the
 * live position (part + seconds, book-global seconds, chapter label) and toasts
 * where it landed with an "Add note" follow-up that opens the note editor. No
 * dialog on capture — the note is optional and comes after. `capture` is null
 * when there is nothing to bookmark (no plugin, no audiobook playing, or — on a
 * book's page, which passes `forBook` — the playing part isn't that book's).
 */
export function useCaptureBookmark(forBook?: {
  id: string;
  parts: { Id: string }[];
}): (() => void) | null {
  const enabled = useBookBookmarksEnabled();
  const p = usePlayer();
  const { position } = usePlayerProgress();
  const { model } = useBookProgress();
  const toast = useToast();
  const current = isAudiobook(p.current) ? p.current : null;
  // The book is the page's when given (membership check), else the playing
  // book as the queue knows it (its first part's id, = Book.id).
  const bookId = useMemo(() => {
    if (!current) return null;
    if (forBook) return forBook.parts.some((x) => x.Id === current.Id) ? forBook.id : null;
    return bookParts(current, p.queue)[0]?.Id ?? null;
  }, [current, p.queue, forBook]);
  const { add } = useBookmarkMutations(bookId);
  if (!enabled || !current || !model || !bookId) return null;
  return () => {
    tap();
    void add(captureBookmark(current, model, position)).then((saved) => {
      if (!saved) return;
      toast(bookmarkedMessage(saved), {
        label: 'Add note',
        onPress: () => bookmarkEditorStore.set({ bookId, bookmark: saved }),
      });
    });
  };
}
