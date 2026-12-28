import { useState } from 'react';
import { bookProgress } from './bookProgress';
import { FinishedDateAlert } from './FinishedDateAlert';
import type { Book } from './groupBooks';

/** On a finished book's page, the "Change date" link at the end of the meta
 * line ("1h 2m · Finished Nov 20, 2026 · Change date") — the way to correct a
 * finish date (a book marked finished long after the fact carries the day it
 * was marked, not read). Renders nothing for an unfinished book. */
export function FinishedDateButton({ book }: { book: Book }) {
  const [open, setOpen] = useState(false);
  if (!bookProgress(book).completed) return null;
  return (
    <>
      <button
        type="button"
        className="book-detail__date-btn cad-meta"
        onClick={() => setOpen(true)}
        data-testid="book-finished-date"
      >
        · <span>Change date</span>
      </button>
      {open && <FinishedDateAlert book={book} onClose={() => setOpen(false)} />}
    </>
  );
}
