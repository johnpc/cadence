import { IonButton, IonIcon } from '@ionic/react';
import { play, playSkipForward } from 'ionicons/icons';
import { TrackArt } from '../player/TrackArt';
import { LikeButton } from '../library/LikeButton';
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
import { WantToReadButton } from './WantToReadButton';
import { pageTitleProps } from '../../components/barPage/usePageBar';

/** The book detail header: cover, title, author, whole-book progress, and the
 * primary actions — Resume (jumps to the part you were on) when started, else
 * Play from the beginning, plus Want to read, favorite, mark-finished,
 * download-all and share controls. */
export function BookHeader({ book }: { book: Book }) {
  const player = usePlayer();
  const author = book.book.AlbumArtist ?? book.book.Artists?.[0] ?? '';
  const progress = bookProgress(book);
  const label = bookProgressLabel(progress);
  const resumeAt = resumePartIndex(book);
  const started = progress.started && !progress.completed;

  return (
    <GradientHeader item={book.book}>
      <header className="book-detail__header" data-testid="book-header">
        <TrackArt item={book.book} size={160} />
        <h1 {...pageTitleProps} className="cad-headline" data-testid="book-title">
          {book.title}
        </h1>
        {author && <p className="book-detail__author cad-byline">{author}</p>}
        <div className="book-detail__meta-line">
          <p className="cad-meta" data-testid="book-progress-label">
            {bookHeaderMeta(book, label)}
          </p>
          <LazyReadAlongMarker book={book} />
        </div>
        <div className="book-detail__actions">
          <IonButton
            className="book-detail__primary"
            onClick={() => playBook(player, book, started ? resumeAt : 0)}
            data-testid="book-play"
          >
            <IonIcon slot="start" icon={started ? playSkipForward : play} />
            {started ? 'Resume' : 'Play'}
          </IonButton>
          {/* Favorite the book — targets its representative item (the first part),
            which getFavoriteAudiobooks/highlightBooks resolve back to this book,
            so it appears in the "Continue listening & favorites" section. */}
          <WantToReadButton book={book} />
          <LikeButton track={book.book} />
          {/* Marks every part played: the book reads "Finished", leaves Continue
            listening, and hides behind the Hide finished chip. */}
          <MarkFinishedButton book={book} />
          <DownloadCollectionButton tracks={book.parts} />
          {/* Shares a readable /audiobook/<slug>-<id8> link (shareLink.itemPath). */}
          <ShareButton item={book.book} />
        </div>
      </header>
    </GradientHeader>
  );
}
