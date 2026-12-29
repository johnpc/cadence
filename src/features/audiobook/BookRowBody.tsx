import { bookProgress } from './bookProgress';
import { bookProgressLabel } from './bookProgressLabel';
import { finishedLabel } from './finishedDate';
import type { Book } from './groupBooks';
import { BookStateGlyphs } from './BookStateGlyphs';
import { useBookScore } from './useBookScores';
import { BookMetaText } from './BookMetaText';
import { audioLengthLabel, bookTotalSeconds } from './bookLength';
import { BookRowTitle } from './BookRowTitle';
import type { CollectionState } from '../downloads/useDownloadCollection';

/** The tappable body of a book row (everything but the cover and the controls):
 * title, the author · score · parts · progress line with its state marks, the
 * reading log's date line (`dated`) and the slim progress bar. Opens the book. */
export function BookRowBody({
  book,
  title,
  position,
  dated,
  onOpen,
  glyphs,
}: {
  book: Book;
  title: string;
  position: number | null;
  dated: boolean;
  onOpen: () => void;
  glyphs: {
    wanted: boolean;
    downloadState: CollectionState;
    downloadFraction: number;
    rating: number;
  };
}) {
  const author = book.book.AlbumArtist ?? book.book.Artists?.[0] ?? '';
  const progress = bookProgress(book);
  // In the log the date gets its own line (a long author name must not clip it).
  const logDate = dated && progress.completed ? finishedLabel(book) : null;
  const progressLabel = logDate ? null : bookProgressLabel(progress);
  const score = useBookScore(book);
  return (
    <button type="button" className="track-row__play" onClick={onOpen} data-testid="book-row-open">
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
            wanted={glyphs.wanted}
            downloadState={glyphs.downloadState}
            downloadFraction={glyphs.downloadFraction}
            rating={glyphs.rating}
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
  );
}
