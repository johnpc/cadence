import { createStoredValue } from '../../lib/store';

/** The Books tab's filter: every book, only the Want to read shortlist (on a
 * bookshelf: the shelved books not yet started), only the ones under way, only
 * the finished ones (the reading log), or only those ready to read along.
 * Per-device (localStorage); anything unrecognised reads as 'all'. */
export type BookFilter = 'all' | 'wanted' | 'reading' | 'finished' | 'readalong';

const FILTERS: readonly BookFilter[] = ['all', 'wanted', 'reading', 'finished', 'readalong'];

export const bookFilterStore = createStoredValue<BookFilter>({
  key: 'cadence.books.filter',
  parse: (raw) =>
    (FILTERS as readonly string[]).includes(raw ?? '') ? (raw as BookFilter) : 'all',
  serialize: (filter) => filter,
});
