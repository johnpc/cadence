import { useEffect } from 'react';
import { useDebounced } from '../../lib/useDebounced';
import { useStore } from '../../lib/store';
import { telemetry } from '../../lib/rum';
import { searchQueryStore } from './searchQueryStore';
import { useSearchResults } from './searchApi';
import { isEmptyGroups, topResult } from './searchGroups';

/** Orchestrates the search box: query state, debounced fetch, grouped results. */
export function useSearch() {
  const query = useStore(searchQueryStore);
  const setQuery = (q: string) => searchQueryStore.set(q);
  const debounced = useDebounced(query, 300);
  const { groups, isLoading, isError, refetch, offline } = useSearchResults(debounced);
  // A settled (debounced) query is one search, however many keystrokes made it.
  // Opt-in usage count only — never the words.
  useEffect(() => {
    if (debounced.trim()) telemetry.track('search');
  }, [debounced]);

  return {
    query,
    setQuery,
    groups,
    isLoading,
    isError,
    refetch,
    /** Searching the downloads on the device (no connection). */
    offline,
    /** The best-match result (drives the Top Result card + Enter-to-play). */
    top: topResult(groups, debounced),
    /** True before the user has typed anything. */
    isIdle: debounced.trim().length === 0,
    isEmpty: !isEmptyGroups(groups) ? false : debounced.trim().length > 0,
  };
}
