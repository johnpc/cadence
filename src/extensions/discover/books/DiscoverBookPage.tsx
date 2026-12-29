import { IonBackButton } from '@ionic/react';
import { useHistory, useLocation, useParams } from 'react-router-dom';
import { BarPage } from '../../../components/barPage/BarPage';
import { pageTitleProps } from '../../../components/barPage/usePageBar';
import { LoadState } from '../../../components/LoadState';
import { bookPath } from '../../../features/audiobook/bookPath';
import { isExtensionEnabled } from '../../flags';
import { CardArt } from '../DiscoverCard';
import { BookDescription } from './BookDescription';
import { EditionsSheet } from './EditionsSheet';
import { bookAddState, bookCopy, bookDetailKicker, bookMeta } from './bookCopy';
import { useBookGrabStatus, useDiscoverBook } from './bookDiscoverQueries';
import type { DiscoverBook } from './bookDiscoverTypes';
import { useBookAvailability } from './bookOverrides';
import { useAddBook } from './useAddBook';
import '../discover.css';
import './discoverBooks.css';

/** A book in full: cover, "Book · <Year>", title, author, "★ 4.4 · 16k readers",
 * up to three genres, where it stands with Cadence, the ONE action, then its
 * description and a link to its Hardcover page. Hydrates from the plugin by
 * Open Library key, so a cold deep link works; a card that opened it carries
 * the summary for an instant first paint. */
export function DiscoverBookPage() {
  // react-router v5 hands the segment back still encoded ("hc%3A101").
  const key = decodeURIComponent(useParams<{ key: string }>().key);
  const carried = useLocation<{ book?: DiscoverBook } | undefined>().state?.book;
  const q = useDiscoverBook(key);
  const book = q.data ?? (carried?.Key === key ? carried : undefined);
  return (
    <BarPage
      kind="detail"
      title={book?.Title ?? 'Book'}
      start={<IonBackButton defaultHref="/discover/books" />}
    >
      <LoadState
        isLoading={!book && q.isLoading}
        isError={!book && q.isError}
        onRetry={() => void q.refetch()}
        isEmpty={!book}
        emptyTitle="Book not found"
        emptyMessage="The catalogue doesn’t know this book."
      >
        {book && <BookHero book={book} description={q.data?.Description ?? null} />}
      </LoadState>
    </BarPage>
  );
}

function BookHero({ book, description }: { book: DiscoverBook; description: string | null }) {
  const history = useHistory();
  const status = useBookGrabStatus();
  const add = useAddBook();
  const availability = useBookAvailability(book);
  const addState = bookAddState(isExtensionEnabled('bookGrab'), status.data);
  const copy = bookCopy('search', { ...book, Availability: availability }, addState);
  const meta = bookMeta(book);
  const genres = book.Genres.slice(0, 3);
  const onAction = () => {
    if (copy.action?.kind === 'open' && book.JellyfinItemId) {
      history.push(bookPath(book.Title, book.JellyfinItemId));
    } else if (copy.action?.kind === 'add') add.open(book);
  };
  return (
    <div data-testid="discover-book" data-availability={availability}>
      <header className="dplaylist__hero dbook__hero">
        <CardArt className="dbook__cover" src={book.Cover} title={book.Title} />
        <div className="dplaylist__text">
          <span className="cad-kicker" data-testid="discover-book-kicker">
            {bookDetailKicker(book.Year)}
          </span>
          <h1
            {...pageTitleProps}
            className="dplaylist__title cad-hero"
            data-testid="discover-book-title"
          >
            {book.Title}
          </h1>
          {book.Author && (
            <p className="cad-meta" data-testid="discover-book-author">
              by {book.Author}
            </p>
          )}
          {meta && (
            <p className="dbook__meta cad-meta" data-testid="discover-book-meta">
              {meta}
            </p>
          )}
          {genres.length > 0 && (
            <ul className="dbook__genres" data-testid="discover-book-genres">
              {genres.map((g) => (
                <li key={g} className="dbook__genre cad-kicker">
                  {g}
                </li>
              ))}
            </ul>
          )}
          <p className="dplaylist__status cad-meta" data-testid="discover-book-status">
            {copy.status}
          </p>
          {copy.action ? (
            <button
              type="button"
              className={`discover-button dplaylist__follow${
                copy.action.kind === 'add' ? ' discover-button--primary' : ''
              }`}
              data-testid="discover-book-action"
              data-action={copy.action.kind}
              disabled={addState === 'disabled' && copy.action.kind === 'add'}
              onClick={onAction}
            >
              {copy.action.label}
            </button>
          ) : (
            availability === 'BeingAdded' && (
              <span className="discover-badge" role="status" data-testid="discover-book-badge">
                <span className="dcard__pulse" aria-hidden="true" />
                On its way
              </span>
            )
          )}
        </div>
      </header>
      <div className="dplaylist__body">
        <BookDescription text={description} />
        {book.Url && (
          <a
            className="dbook__link"
            href={book.Url}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="discover-book-link"
          >
            View on Hardcover
          </a>
        )}
      </div>
      <EditionsSheet book={add.sheet} grab={add.grab} onPick={add.pick} onClose={add.close} />
    </div>
  );
}
