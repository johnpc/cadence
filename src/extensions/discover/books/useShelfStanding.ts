import { useBookShelfEnabled, useShelfToggle } from '../../../features/bookshelf/useBookShelf';
import { useShelfBookId } from '../../../features/bookshelf/useShelfBookId';
import type { ShelfStanding } from './bookCopy';

/** Where a book stands with the reader's bookshelf (the plugin's, when kept),
 * from the library item Discover knows for it: 'none' without a shelf, 'kept'
 * when the shelf exists but the book is not on Cadence (`itemId` null),
 * else shelved / unshelved — with the toggle that puts it on the shelf. */
export function useShelfStanding(itemId: string | null): {
  standing: ShelfStanding;
  shelve: () => void;
} {
  const enabled = useBookShelfEnabled();
  const bookId = useShelfBookId(itemId);
  const toggle = useShelfToggle({ id: bookId ?? '' });
  if (!enabled) return { standing: 'none', shelve: () => undefined };
  if (!bookId) return { standing: 'kept', shelve: () => undefined };
  return { standing: toggle.shelved ? 'shelved' : 'unshelved', shelve: toggle.toggle };
}
