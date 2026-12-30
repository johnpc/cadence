import { useHistory } from 'react-router-dom';
import { bookPath } from '../../../features/audiobook/bookPath';
import { useLibraryBook } from '../../../features/bookshelf/useLibraryBook';
import { imageUrl } from '../../../lib/jellyfinStream';
import { DiscoverCard } from '../DiscoverCard';
import { communityCopy, communitySentence } from './bookCopy';
import type { CommunityItem } from './bookDiscoverTypes';
import { useShelfStanding } from './useShelfStanding';

/** One "From the community" card: a library book with what readers did with
 * it as its meta line ("3 readers have finished this"), and the usual shelf
 * standing — Open, or Add to bookshelf. The cover comes from the library item. */
export function CommunityCard({ item }: { item: CommunityItem }) {
  const history = useHistory();
  const book = useLibraryBook(item.ItemId);
  const shelf = useShelfStanding(item.ItemId);
  const copy = communityCopy(shelf.standing);
  const open = () => history.push(bookPath(item.Title, item.ItemId));
  return (
    <DiscoverCard
      kind="book"
      title={item.Title}
      subtitle={item.Author ?? undefined}
      meta={communitySentence(item)}
      art={book ? imageUrl(book.book) : null}
      copy={copy}
      availability="OnCadence"
      onOpen={open}
      onAction={() => (copy.action?.kind === 'shelve' ? shelf.shelve() : open())}
    />
  );
}
