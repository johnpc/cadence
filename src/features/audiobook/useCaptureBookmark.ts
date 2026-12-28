import { useMemo } from 'react';
import { usePlayer } from '../player/usePlayer';
import { readLiveProgress } from '../player/liveProgress';
import { useToast } from '../toast/useToast';
import { tap } from '../../lib/haptics';
import { bookmarkEditorStore } from './bookmarkEditorStore';
import { bookmarkedMessage } from './bookmarkText';
import { bookParts, bookPosition } from './bookPosition';
import { captureBookmark } from './captureBookmark';
import { isAudiobook } from './isAudiobook';
import { useBookBookmarksEnabled, useBookmarkMutations } from './useBookBookmarks';
import { useChapters } from './useChapters';

/**
 * "Bookmark this moment" for whatever audiobook is playing: ONE tap saves the
 * live position (part + seconds, book-global seconds, chapter label) and toasts
 * where it landed with an "Add note" follow-up that opens the note editor. No
 * dialog on capture — the note is optional and comes after. The playhead is
 * read AT THE TAP (readLiveProgress), not subscribed to, so the book page that
 * hosts this button never re-renders with the ticks. `capture` is null when
 * there is nothing to bookmark (no plugin, no audiobook playing, or — on a
 * book's page, which passes `forBook` — the playing part isn't that book's).
 */
export function useCaptureBookmark(forBook?: {
  id: string;
  parts: { Id: string }[];
}): (() => void) | null {
  const enabled = useBookBookmarksEnabled();
  const p = usePlayer();
  const toast = useToast();
  const current = isAudiobook(p.current) ? p.current : null;
  const { chapters } = useChapters(current);
  const parts = useMemo(() => (current ? bookParts(current, p.queue) : []), [current, p.queue]);
  // The book is the page's when given (membership check), else the playing
  // book as the queue knows it (its first part's id, = Book.id).
  const bookId = useMemo(() => {
    if (!current) return null;
    if (forBook) return forBook.parts.some((x) => x.Id === current.Id) ? forBook.id : null;
    return parts[0]?.Id ?? null;
  }, [current, parts, forBook]);
  const { add } = useBookmarkMutations(bookId);
  if (!enabled || !current || !bookId) return null;
  return () => {
    tap();
    const { position, duration } = readLiveProgress();
    const model = bookPosition({ current, parts, position, duration, chapters, rate: p.rate });
    void add(captureBookmark(current, model, position)).then((saved) => {
      if (!saved) return;
      toast(bookmarkedMessage(saved), {
        label: 'Add note',
        onPress: () => bookmarkEditorStore.set({ bookId, bookmark: saved }),
      });
    });
  };
}
