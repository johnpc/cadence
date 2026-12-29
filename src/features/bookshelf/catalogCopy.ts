import { BOOK_SORTS, type BookSort } from '../audiobook/sortBooks';

/** The sorts that make sense for a catalog you have not read: A–Z, newest on
 * the server, and (when the plugin serves scores) the community's favourites. */
export function catalogSorts(scoresEnabled: boolean): { value: BookSort; label: string }[] {
  return BOOK_SORTS.filter(
    (s) => s.value === 'alpha' || s.value === 'added' || (scoresEnabled && s.value === 'score'),
  );
}

/** "219 books on Cadence · 12 on your bookshelf" — the catalog's one-line intro. */
export function catalogIntro(total: number, shelved: number): string {
  const books = total === 1 ? '1 book' : `${total} books`;
  return `${books} on Cadence · ${shelved} on your bookshelf. Add the ones you want.`;
}
