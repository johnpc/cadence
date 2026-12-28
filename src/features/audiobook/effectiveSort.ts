import type { BookFilter } from './bookFilterStore';
import type { BookSort } from './sortBooks';

/** The sort in force: the user's explicit pick, else the view's natural order —
 * the Finished view (a reading log) opens newest-finished first, everything
 * else A–Z. */
export function effectiveSort(chosen: BookSort | null, filter: BookFilter): BookSort {
  return chosen ?? (filter === 'finished' ? 'finished' : 'alpha');
}
