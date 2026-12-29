import { CardRow, DiscoverShelf } from '../DiscoverShelf';
import { BookCard, type BookActions } from './BookCard';
import { sourceName } from './bookCopy';
import {
  useBookNewReleases,
  useBookSearch,
  usePopularNewBooks,
  useTrendingBooks,
} from './bookDiscoverQueries';

/** "Trending on Hardcover" (or Open Library, when the server has no Hardcover
 * token): the most-read books right now, each marked where it stands with
 * Cadence. The shelf is named after the source the books actually came from. */
export function TrendingBooksSection({ actions }: { actions: BookActions }) {
  const q = useTrendingBooks();
  const books = q.data?.Books ?? [];
  const source = sourceName(books[0]?.Source ?? 'Hardcover');
  return (
    <DiscoverShelf
      title={`Trending on ${source}`}
      state={q}
      isEmpty={books.length === 0}
      emptyTitle={`${source} isn’t answering right now`}
      emptyMessage="Trending books will show up when it’s back."
      testId="discover-books-trending"
    >
      <CardRow testId="discover-books-trending-row">
        {books.map((b) => (
          <BookCard key={b.Key} book={b} context="trending" actions={actions} />
        ))}
      </CardRow>
    </DiscoverShelf>
  );
}

/** "New from authors on Cadence": recent books by the authors already in the
 * Books library. Says how to get some when the library has no authors yet. */
export function BookNewReleasesSection({ actions }: { actions: BookActions }) {
  const q = useBookNewReleases();
  const books = q.data?.Books ?? [];
  const noAuthors = q.data?.Authors === 0;
  return (
    <DiscoverShelf
      title="New from authors on Cadence"
      state={q}
      isEmpty={books.length === 0}
      emptyTitle={noAuthors ? 'No authors on Cadence yet' : 'Nothing new just yet'}
      emptyMessage={
        noAuthors
          ? 'Add a few audiobooks and their authors’ new books show up here.'
          : 'New books from the authors on Cadence show up here as they come out.'
      }
      testId="discover-books-new"
    >
      <CardRow testId="discover-books-new-row">
        {books.map((b) => (
          <BookCard key={b.Key} book={b} context="new" actions={actions} />
        ))}
      </CardRow>
    </DiscoverShelf>
  );
}

/** "Popular new releases": the most-read books of the last two months
 * (Hardcover only — the shelf hides itself on an Open Library server). */
export function PopularNewSection({ actions }: { actions: BookActions }) {
  const q = usePopularNewBooks();
  const books = q.data?.Books ?? [];
  return (
    <DiscoverShelf
      title="Popular new releases"
      state={q}
      isEmpty={books.length === 0}
      hideWhenEmpty
      testId="discover-books-popular"
    >
      <CardRow testId="discover-books-popular-row">
        {books.map((b) => (
          <BookCard key={b.Key} book={b} context="popular" actions={actions} />
        ))}
      </CardRow>
    </DiscoverShelf>
  );
}

/** What a book search finds in the catalogue, each marked on/off Cadence. */
export function BookSearchResults({ query, actions }: { query: string; actions: BookActions }) {
  const q = useBookSearch(query);
  const books = q.data?.Books ?? [];
  return (
    <div data-testid="discover-books-results">
      <DiscoverShelf
        title="Books"
        state={q}
        isEmpty={books.length === 0}
        emptyTitle={`No books match “${query}”`}
        emptyMessage="Try the author’s name or a different spelling."
        testId="discover-books-search"
      >
        <CardRow testId="discover-books-search-row">
          {books.map((b) => (
            <BookCard key={b.Key} book={b} context="search" actions={actions} />
          ))}
        </CardRow>
      </DiscoverShelf>
    </div>
  );
}
