import type { BookFilter } from './bookFilterStore';

/** The main section's heading on the Books tab, by what's narrowing it. On a
 * bookshelf the unfiltered list is "Your bookshelf", not "All audiobooks". */
export function sectionTitle(
  searching: boolean,
  filter: BookFilter,
  hideFinished: boolean,
  shelf = false,
): string {
  if (searching) return shelf ? 'On your bookshelf' : 'Results';
  if (filter === 'readalong') return 'Ready to read along';
  if (filter === 'wanted') return 'Want to read';
  if (filter === 'reading') return 'Reading now';
  if (filter === 'finished') return 'Finished audiobooks';
  if (shelf) return hideFinished ? 'Your bookshelf · unfinished' : 'Your bookshelf';
  return hideFinished ? 'Unfinished audiobooks' : 'All audiobooks';
}

/** The bookshelf's own words. */
export const SHELF_COPY = {
  empty: 'You haven’t added any books to your bookshelf yet. Find great books on the Discover tab!',
  emptyNoDiscover:
    'You haven’t added any books to your bookshelf yet. Browse everything on Cadence and add the ones you want.',
  discover: 'Go to Discover',
  browse: (count: number) =>
    count === 1
      ? 'Browse everything on Cadence · 1 book'
      : `Browse everything on Cadence · ${count} books`,
  alsoOnCadence: 'Also on Cadence',
  catalogTitle: 'Cadence',
  add: (title: string) => `Add ${title} to your bookshelf`,
  remove: (title: string) => `Remove ${title} from your bookshelf`,
} as const;

/** The empty state when a filter leaves nothing to list (the library itself is
 * not empty — that case is the page-level empty state). */
export function emptyCopy(
  filter: BookFilter,
  hideFinished: boolean,
): { title: string; message: string } {
  if (filter === 'readalong') {
    return {
      title: 'No books ready to read along yet',
      message: 'Books show up here once Storyteller has synced their text and audio.',
    };
  }
  if (filter === 'wanted') {
    return {
      title: 'Nothing on your Want to read list',
      message: 'Tap the bookmark on a book to shortlist it here.',
    };
  }
  if (filter === 'reading') {
    return {
      title: 'Nothing under way',
      message: 'Start a book and it shows up here until you finish it.',
    };
  }
  if (filter === 'finished') {
    return {
      title: 'No finished books yet',
      message: 'Mark a book finished from its page or its “…” menu and it joins your reading log.',
    };
  }
  if (hideFinished) {
    return {
      title: 'All finished',
      message: 'Every audiobook here is marked finished. Turn off “Hide finished” to see them.',
    };
  }
  return { title: 'No audiobooks', message: 'Nothing to list here yet.' };
}
