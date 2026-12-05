import { createStoredValue } from '../../lib/store';

/** The Books tab's filter: every book, only the Want to read shortlist, or
 * only those ready to read along. Per-device (localStorage); anything
 * unrecognised reads as 'all'. */
export type BookFilter = 'all' | 'wanted' | 'readalong';

export const bookFilterStore = createStoredValue<BookFilter>({
  key: 'cadence.books.filter',
  parse: (raw) => (raw === 'readalong' || raw === 'wanted' ? raw : 'all'),
  serialize: (filter) => filter,
});
