import { IonButton, IonIcon } from '@ionic/react';
import { play, playSkipForward } from 'ionicons/icons';
import { TrackArt } from '../player/TrackArt';
import { DownloadCollectionButton } from '../downloads/DownloadCollectionButton';
import { ShareButton } from '../share/ShareButton';
import { playBook } from './playBook';
import { bookProgress } from './bookProgress';
import { bookProgressLabel } from './bookProgressLabel';
import { bookHeaderMeta } from './bookInfo';
import { GradientHeader } from '../color/GradientHeader';
import { resumePartIndex } from './resumePartIndex';
import { usePlayer } from '../player/usePlayer';
import type { Book } from './groupBooks';
import { LazyReadAlongMarker } from '../readalong/LazyReadAlongMarker';
import { MarkFinishedButton } from './MarkFinishedButton';
import { FinishedDateButton } from './FinishedDateButton';
import { finishedLabel } from './finishedDate';
import { WantToReadButton } from './WantToReadButton';
import { ShelfToggleButton } from '../bookshelf/ShelfToggleButton';
import { useBookShelfEnabled } from '../bookshelf/useBookShelf';
import { BookmarkHereButton } from './BookmarkHereButton';
import { bookmarkCount } from './bookmarkText';
import { useBookBookmarks, useBookBookmarksEnabled } from './useBookBookmarks';
import { pageTitleProps } from '../../components/barPage/usePageBar';
import { useBookScore } from './useBookScores';
import { ScoreLine } from './ScoreLine';
import { SeriesLine } from './SeriesLine';
import { useBookSeries } from './bookSeriesApi';

/** The book detail header: cover, title, author, whole-book progress, and the
 * community score line when the server has one, and the
 * primary actions — Resume (jumps to the part you were on) when started, else
 * Play from the beginning, plus Want to read (the book's favorite, as a
 * bookmark), mark-finished, bookmark-this-moment (while playing), download-all
 * and share controls; a finished book also shows when it was finished, with a
 * way to change that date. The meta line also counts the book's bookmarks. A
 * book in a series says so under its author ("Book 2 of …" → the series view). */
export function BookHeader({ book }: { book: Book }) {
  const player = usePlayer();
  const author = book.book.AlbumArtist ?? book.book.Artists?.[0] ?? '';
  const progress = bookProgress(book);
  // A finished book's meta names the day ("Finished Nov 20, 2026") — the reading log's date.
  const label = progress.completed ? finishedLabel(book) : bookProgressLabel(progress);
  const resumeAt = resumePartIndex(book);
  const started = progress.started && !progress.completed;
  const bookmarks = useBookBookmarks(useBookBookmarksEnabled() ? book.id : null);
  const score = useBookScore(book);
  // With a series resolved the heading drops the series text ("Low Water", not
  // "Low Water (Tidewater, Book 2)") — the series line right below says it once.
  const series = useBookSeries(book);
  const shelf = useBookShelfEnabled();

  return (
    <GradientHeader item={book.book}>
      <header className="book-detail__header" data-testid="book-header">
        <TrackArt item={book.book} size={160} />
        <h1 {...pageTitleProps} className="cad-headline" data-testid="book-title">
          {series?.title ?? book.title}
        </h1>
        {author && <p className="book-detail__author cad-byline">{author}</p>}
        {/* "Book 2 of <series>" → the Books tab grouped by series, at this one. */}
        <SeriesLine book={book} />
        <div className="book-detail__meta-line">
          <p className="cad-meta" data-testid="book-progress-label">
            {bookHeaderMeta(book, label, bookmarkCount(bookmarks.length))}
          </p>
          {/* "· Change date" — corrects a finished book's date (reading log). */}
          <FinishedDateButton book={book} />
          <LazyReadAlongMarker book={book} />
        </div>
        {/* The community rating with its source named and linked (plugin-served). */}
        {score && <ScoreLine score={score} />}
        <div className="book-detail__actions">
          <IonButton
            className="book-detail__primary"
            onClick={() => playBook(player, book, started ? resumeAt : 0)}
            data-testid="book-play"
          >
            <IonIcon slot="start" icon={started ? playSkipForward : play} />
            {started ? 'Resume' : 'Play'}
          </IonButton>
          {/* With a bookshelf: add to / remove from it. Otherwise shortlists the book
            (favorites its first part) — the Want to read chip shows exactly these. */}
          {shelf ? <ShelfToggleButton book={book} /> : <WantToReadButton book={book} />}
          {/* Marks every part played: the book reads "Finished", leaves Continue
            listening, and hides behind the Hide finished chip. */}
          <MarkFinishedButton book={book} />
          {/* Marks the moment being heard — only while this book is playing. */}
          <BookmarkHereButton book={book} />
          <DownloadCollectionButton tracks={book.parts} />
          {/* Shares a readable /audiobook/<slug>-<id8> link (shareLink.itemPath). */}
          <ShareButton item={book.book} />
        </div>
      </header>
    </GradientHeader>
  );
}
