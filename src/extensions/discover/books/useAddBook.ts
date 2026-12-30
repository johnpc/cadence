import { useCallback, useState } from 'react';
import { useToast } from '../../../features/toast/useToast';
import { telemetry } from '../../../lib/rum';
import { GrabError, grabBook } from './bookDiscoverApi';
import type { BookEdition, DiscoverBook } from './bookDiscoverTypes';
import { grabFailedToast, grabToast } from './bookCopy';
import { markBookAdding } from './bookOverrides';
import { useQueryClient } from '@tanstack/react-query';
import { bookShelfEnabled } from '../../../lib/runtimeConfig';
import { BOOK_SHELF_KEY } from '../../../features/bookshelf/useBookShelf';

/** Where the grab stands — ONE state: nothing running, an edition being sent to
 * BookGrab, or the last one refused (the row shows why and offers Try again). */
export type GrabPhase =
  | { kind: 'idle' }
  | { kind: 'busy'; editionId: string }
  | { kind: 'failed'; editionId: string; message: string };

const IDLE: GrabPhase = { kind: 'idle' };

/** Pure: the sentence a failed grab shows, from whatever was thrown. */
export function grabFailureMessage(e: unknown): string {
  if (e instanceof GrabError) return e.failure.Error;
  if (e instanceof Error) return e.message;
  return 'BookGrab didn’t answer';
}

/** Drives "Add to Cadence" for books: opens the editions sheet for a book, sends
 * the picked edition to BookGrab, toasts the outcome and — only on success —
 * flips every card for that book to "Being added" (session override) and closes
 * the sheet. A refused grab keeps the sheet open with the failed row marked, so
 * it is clear the book is NOT on its way. */
export function useAddBook() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [sheet, setSheet] = useState<DiscoverBook | null>(null);
  const [grab, setGrab] = useState<GrabPhase>(IDLE);

  const open = useCallback((book: DiscoverBook) => {
    setSheet(book);
    setGrab(IDLE);
  }, []);

  const close = useCallback(() => {
    setSheet(null);
    setGrab(IDLE);
  }, []);

  const pick = useCallback(
    async (edition: BookEdition) => {
      if (!sheet) return;
      setGrab({ kind: 'busy', editionId: edition.Id });
      telemetry.track('request_book');
      try {
        const res = await grabBook({
          TorrentLink: edition.TorrentLink,
          Title: sheet.Title,
          Author: sheet.Author ?? edition.Author,
        });
        markBookAdding(sheet.Title, sheet.Author);
        toast(grabToast(sheet.Title, edition, res.Duplicate, bookShelfEnabled()));
        // The plugin now remembers the request: refresh the shelf's Pending list.
        void queryClient.invalidateQueries({ queryKey: BOOK_SHELF_KEY });
        close();
      } catch (e) {
        const message = grabFailureMessage(e);
        setGrab({ kind: 'failed', editionId: edition.Id, message });
        toast(grabFailedToast(sheet.Title, message), undefined, 'danger');
      }
    },
    [sheet, toast, close, queryClient],
  );

  return { sheet, grab, open, close, pick };
}

export type AddBookActions = ReturnType<typeof useAddBook>;
