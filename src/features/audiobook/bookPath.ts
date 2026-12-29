import { bookTitle, displayTitle } from './bookTitle';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

/**
 * Readable book links: `/audiobook/<slug>-<id8>`, e.g.
 * `/audiobook/hogfather-discworld-book-20-49614fe6`. The slug is for people (it
 * reads in a chat bubble); the 8-hex suffix is what resolves the book, so a
 * retitled book still opens. The route also takes the full 32-hex id (every link
 * shared before this) and a bare slug (`/audiobook/hogfather-discworld-book-20`).
 * This module BUILDS links (the share button needs it in the entry bundle);
 * reading one back is bookLink.ts, which only the lazy book page loads.
 */

/** "Hogfather: Discworld, Book 20" → "hogfather-discworld-book-20". */
export function bookSlug(title: string): string {
  return displayTitle(title)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** The readable path for a book, from its title and (group or part) id. */
export function bookPath(title: string, id: string): string {
  const slug = bookSlug(title);
  const id8 = id.replace(/-/g, '').slice(0, 8).toLowerCase();
  return slug ? `/audiobook/${slug}-${id8}` : `/audiobook/${id}`;
}

/** The readable path for any part of a book (an AudioBook item). The suffix is
 * that part's id; the resolver maps any part back to its book. */
export function bookPathForItem(item: JellyfinItem): string {
  return bookPath(bookTitle(item, 2), item.Id);
}
