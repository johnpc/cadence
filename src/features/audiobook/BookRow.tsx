import { useState } from 'react';
import { useHistory } from 'react-router-dom';
import { playBook } from './playBook';
import { usePlayer } from '../player/usePlayer';
import { TrackArt } from '../player/TrackArt';
import type { Book } from './groupBooks';
import { BookMenu } from './BookMenu';
import { BookRowBody } from './BookRowBody';
import { FinishedDateAlert } from './FinishedDateAlert';
import { useBookActions } from './useBookActions';
import { useBookRating } from './useBookRatings';
import { ShelfToggleButton } from '../bookshelf/ShelfToggleButton';
import './bookRow.css';

/** One book in the audiobook library: a roomy row — 60 px cover, title, then an
 * author · ★ community score · length ("10h 30m") · parts · progress line ("42% · 3h left" / "Finished") ending in the
 * book's state marks (your star rating, Want to read bookmark, download badge). The row SHOWS
 * state; it acts through one "…" menu (play/resume, Want to read, mark
 * finished, set finished date, clear progress, download, share) so nothing on
 * the row is a target but the row itself (opens the book), the cover (plays it)
 * and the menu. In the reading log (`dated`) a finished book's line carries its
 * finish date ("Finished Nov 20, 2026"). Read-along state lives on the book's
 * page. The cover starts the whole book as a queue (a single file is a one-item
 * queue) so multi-part books play straight through; resume applies to the
 * current part (useAudiobookResume). `resumable` marks a Continue listening row.
 * Under a series heading (the By series view) the row gets its `position` as a
 * leading "#2" badge and a `title` without the series text. With a bookshelf,
 * the menu's shortlist entry becomes Add to / Remove from your bookshelf. */
export function BookRow({
  book,
  resumable,
  dated = false,
  position = null,
  title = book.title,
  addable = false,
}: {
  book: Book;
  resumable?: boolean;
  dated?: boolean;
  position?: number | null;
  title?: string;
  /** A catalog row (everything on Cadence / Also on Cadence): shows the
   * add-to-bookshelf control inline, before the menu. */
  addable?: boolean;
}) {
  const player = usePlayer();
  const history = useHistory();
  const [dateOpen, setDateOpen] = useState(false);
  const actions = useBookActions(book, resumable, () => setDateOpen(true));
  const rating = useBookRating(book);
  const isCurrent = book.parts.some((p) => p.Id === player.current?.Id);
  const open = () => history.push(`/audiobook/${encodeURIComponent(book.id)}`);

  return (
    <div
      className={isCurrent ? 'track-row book-row track-row--current' : 'track-row book-row'}
      data-testid="book-row"
    >
      <button
        type="button"
        className="track-row__art-btn"
        data-testid="book-row-play"
        onClick={() => playBook(player, book)}
        aria-label={`Play ${book.title}`}
      >
        <TrackArt item={book.book} size={60} />
      </button>
      <BookRowBody
        book={book}
        title={title}
        position={position}
        dated={dated}
        onOpen={open}
        glyphs={{
          wanted: actions.shelf ? false : actions.wanted,
          downloadState: actions.downloadState,
          downloadFraction: actions.downloadFraction,
          rating,
        }}
      />
      {addable && <ShelfToggleButton book={book} named testId="book-row-shelf" />}
      <BookMenu title={book.title} actions={actions} />
      {dateOpen && <FinishedDateAlert book={book} onClose={() => setDateOpen(false)} />}
    </div>
  );
}
