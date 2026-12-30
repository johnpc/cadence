/** Book Discover's server state, all through react-query. Every hook returns
 * what LoadState needs (data, isLoading, isError, refetch). */
import { useQuery } from '@tanstack/react-query';
import { isExtensionEnabled } from '../../flags';
import { isSearchable } from '../discoverQueries';
import { bookCommunityEnabled } from '../../../lib/runtimeConfig';
import {
  getBookGrabStatus,
  getCommunityBooks,
  getBookNewReleases,
  getDiscoverBook,
  getEditions,
  getPopularNewBooks,
  getTrendingBooks,
  searchBooks,
} from './bookDiscoverApi';

const MINUTE = 60_000;

export const bookDiscoverKeys = {
  trending: ['discover', 'books', 'trending'] as const,
  newReleases: ['discover', 'books', 'new-releases'] as const,
  popularNew: ['discover', 'books', 'popular-new'] as const,
  search: (q: string) => ['discover', 'books', 'search', q] as const,
  book: (key: string) => ['discover', 'books', 'book', key] as const,
  editions: (title: string, author: string) =>
    ['discover', 'books', 'editions', title, author] as const,
  status: ['discover', 'books', 'status'] as const,
  community: ['discover', 'books', 'community'] as const,
};

/** The "From the community" feed — only where the plugin serves it. */
export function useCommunityBooks() {
  return useQuery({
    queryKey: bookDiscoverKeys.community,
    queryFn: getCommunityBooks,
    enabled: bookCommunityEnabled(),
    staleTime: 5 * MINUTE,
  });
}

export function useTrendingBooks() {
  return useQuery({
    queryKey: bookDiscoverKeys.trending,
    queryFn: getTrendingBooks,
    staleTime: 10 * MINUTE,
  });
}

export function usePopularNewBooks() {
  return useQuery({
    queryKey: bookDiscoverKeys.popularNew,
    queryFn: getPopularNewBooks,
    staleTime: 30 * MINUTE,
  });
}

export function useBookNewReleases() {
  return useQuery({
    queryKey: bookDiscoverKeys.newReleases,
    queryFn: getBookNewReleases,
    staleTime: 30 * MINUTE,
  });
}

/** Books matching `q` — only once there is something to search for. */
export function useBookSearch(q: string) {
  const query = q.trim();
  return useQuery({
    queryKey: bookDiscoverKeys.search(query),
    queryFn: () => searchBooks(query),
    enabled: isSearchable(query),
    staleTime: 5 * MINUTE,
  });
}

/** One book with its description (the book page's own fetch). */
export function useDiscoverBook(key: string) {
  return useQuery({
    queryKey: bookDiscoverKeys.book(key),
    queryFn: () => getDiscoverBook(key),
    enabled: key.length > 0,
    staleTime: 30 * MINUTE,
  });
}

/** The editions BookGrab offers for a title — fetched while the sheet is open. */
export function useEditions(title: string, author: string | null, enabled: boolean) {
  return useQuery({
    queryKey: bookDiscoverKeys.editions(title, author ?? ''),
    queryFn: () => getEditions(title, author),
    enabled: enabled && title.length > 0,
    staleTime: 5 * MINUTE,
  });
}

/** BookGrab's health — asked only where the server offers book requests. */
export function useBookGrabStatus() {
  return useQuery({
    queryKey: bookDiscoverKeys.status,
    queryFn: getBookGrabStatus,
    enabled: isExtensionEnabled('bookGrab'),
    staleTime: MINUTE,
  });
}
