import { useHistory } from 'react-router-dom';
import { bookPath } from '../../../features/audiobook/bookPath';
import { DiscoverCard } from '../DiscoverCard';
import { discoverBookPath } from '../discoverPaths';
import { bookCopy, bookMeta, type BookAddState, type BookContext } from './bookCopy';
import { useShelfStanding } from './useShelfStanding';
import type { DiscoverBook } from './bookDiscoverTypes';
import { useBookAvailability } from './bookOverrides';
import type { AddBookActions } from './useAddBook';

/** What every book card needs from its page: the sheet opener and whether
 * adding is possible right now (BookGrab's health, decided once per page). */
export interface BookActions {
  add: AddBookActions;
  addState: BookAddState;
}

/** A book on Discover (trending, a new release, or a search result): on Cadence
 * → Open its library page, or Add to bookshelf when it is not on yours yet; not
 * yet on Cadence → Add to Cadence (pick an edition); on its way → a badge.
 * Tapping the title opens the book's own Discover page. */
export function BookCard({
  book,
  context,
  actions,
}: {
  book: DiscoverBook;
  context: BookContext;
  actions: BookActions;
}) {
  const history = useHistory();
  const availability = useBookAvailability(book);
  const shelf = useShelfStanding(availability === 'OnCadence' ? book.JellyfinItemId : null);
  // Not on Cadence yet + a shelf kept = 'kept': a request will land on the shelf.
  const copy = bookCopy(
    context,
    { ...book, Availability: availability },
    actions.addState,
    shelf.standing,
  );
  const onAction = () => {
    if (copy.action?.kind === 'open' && book.JellyfinItemId) {
      history.push(bookPath(book.Title, book.JellyfinItemId));
    } else if (copy.action?.kind === 'shelve') shelf.shelve();
    else if (copy.action?.kind === 'add') actions.add.open(book);
  };
  return (
    <DiscoverCard
      kind="book"
      title={book.Title}
      subtitle={book.Author ?? undefined}
      meta={bookMeta(book) ?? undefined}
      art={book.Cover}
      copy={copy}
      availability={availability}
      disabled={actions.addState === 'disabled' && copy.action?.kind === 'add'}
      onOpen={() => history.push(discoverBookPath(book.Key), { book })}
      onAction={onAction}
    />
  );
}
