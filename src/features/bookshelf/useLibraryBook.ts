import { useMemo } from 'react';
import { groupBooks, type Book } from '../audiobook/groupBooks';
import { useAudiobookLibrary } from '../audiobook/useAudiobookLibrary';

/** The library book any of its parts belongs to, from the (cached) library —
 * for surfaces that only know an item id (the community feed). Null until the
 * library has loaded or when the item is not in it. */
export function useLibraryBook(itemId: string | null): Book | null {
  const { books } = useAudiobookLibrary();
  const byPart = useMemo(() => {
    const map = new Map<string, Book>();
    for (const book of groupBooks(books)) for (const part of book.parts) map.set(part.Id, book);
    return map;
  }, [books]);
  return itemId ? (byPart.get(itemId) ?? null) : null;
}
