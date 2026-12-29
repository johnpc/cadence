import { useMemo } from 'react';
import { groupBooks } from '../audiobook/groupBooks';
import { useAudiobookLibrary } from '../audiobook/useAudiobookLibrary';

/** The bookshelf keys a book by its FIRST part's id (`Book.id`); Discover hands
 * us "the AudioBook item" for a book on Cadence, which may be any part of a
 * multi-file book. Resolve it through the (cached) library so a shelf write
 * lands on the id the Books tab reads. Null while the library has not loaded or
 * when the item is not in it. */
export function useShelfBookId(itemId: string | null): string | null {
  const { books } = useAudiobookLibrary();
  const byPart = useMemo(() => {
    const map = new Map<string, string>();
    for (const book of groupBooks(books)) for (const part of book.parts) map.set(part.Id, book.id);
    return map;
  }, [books]);
  return itemId ? (byPart.get(itemId) ?? null) : null;
}
