import type { BookFilter } from './bookFilterStore';

/** The main section's heading on the Books tab, by what's narrowing it. */
export function sectionTitle(
  searching: boolean,
  filter: BookFilter,
  hideFinished: boolean,
): string {
  if (searching) return 'Results';
  if (filter === 'readalong') return 'Ready to read along';
  if (filter === 'wanted') return 'Want to read';
  if (filter === 'finished') return 'Finished audiobooks';
  return hideFinished ? 'Unfinished audiobooks' : 'All audiobooks';
}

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
