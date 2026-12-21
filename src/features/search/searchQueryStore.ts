import { createStore } from '../../lib/store';

/**
 * What is typed in the Search box — a module store, not component state, so
 * the query survives the tab shell being remounted (the shell is keyed by
 * ShellMode: losing the connection mid-search swaps to the offline shell and
 * the Search page is created anew; the user's words must still be there).
 */
export const searchQueryStore = createStore<string>('');

/** Test-only: forget the query between cases. */
export const __resetSearchQuery = (): void => searchQueryStore.set('');
