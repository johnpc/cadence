import { useState } from 'react';
import { useHistory } from 'react-router-dom';
import { playBook } from './playBook';
import { usePlayer } from '../player/usePlayer';
import { TrackArt } from '../player/TrackArt';
import { bookProgress } from './bookProgress';
import { bookProgressLabel } from './bookProgressLabel';
import { finishedLabel } from './finishedDate';
import type { Book } from './groupBooks';
import { BookMenu } from './BookMenu';
import { BookStateGlyphs } from './BookStateGlyphs';
import { FinishedDateAlert } from './FinishedDateAlert';
import { useBookActions } from './useBookActions';
import { useBookRating } from './useBookRatings';
import { useBookScore } from './useBookScores';
import { BookMetaText } from './BookMetaText';
import { audioLengthLabel, bookTotalSeconds } from './bookLength';
import { BookRowTitle } from './BookRowTitle';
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
 * leading "#2" badge and a `title` without the series text. */
export function BookRow({
  book,
  resumable,
  dated = false,
  position = null,
  title = book.title,
}: {
  book: Book;
  resumable?: boolean;
  dated?: boolean;
  position?: number | null;
  title?: string;
}) {
  const player = usePlayer();
  const history = useHistory();
  const [dateOpen, setDateOpen] = useState(false);
  const actions = useBookActions(book, resumable, () => setDateOpen(true));
  const rating = useBookRating(book);
  const isCurrent = book.parts.some((p) => p.Id === player.current?.Id);
  const author = book.book.AlbumArtist ?? book.book.Artists?.[0] ?? '';
  const progress = bookProgress(book);
  // In the log the date gets its own line (a long author name must not clip it).
  const logDate = dated && progress.completed ? finishedLabel(book) : null;
  const progressLabel = logDate ? null : bookProgressLabel(progress);
  const score = useBookScore(book);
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
      <button type="button" className="track-row__play" onClick={open} data-testid="book-row-open">
        <span className="track-row__meta">
          <BookRowTitle title={title} position={position} />
          <span className="track-row__artist book-row__meta">
            <BookMetaText
              author={author}
              score={score}
              length={audioLengthLabel(bookTotalSeconds(book))}
              parts={book.parts.length}
              progressLabel={progressLabel}
            />
            <BookStateGlyphs
              wanted={actions.wanted}
              downloadState={actions.downloadState}
              downloadFraction={actions.downloadFraction}
              rating={rating}
            />
          </span>
          {logDate && (
            <span className="book-row__finished cad-meta" data-testid="book-row-finished">
              {logDate}
            </span>
          )}
          {progress.started && !progress.completed && (
            <span
              className="book-row__bar"
              data-testid="book-row-progress"
              style={{ ['--frac' as string]: progress.fraction }}
            />
          )}
        </span>
      </button>
      <BookMenu title={book.title} actions={actions} />
      {dateOpen && <FinishedDateAlert book={book} onClose={() => setDateOpen(false)} />}
    </div>
  );
}
