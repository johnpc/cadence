import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usePluginConfigHydrated } from '../../lib/pluginConfigHydration';
import { bookRatingsEnabled } from '../../lib/runtimeConfig';
import { tap } from '../../lib/haptics';
import { useToast } from '../toast/useToast';
import {
  deleteBookRating,
  getBookRatings,
  putBookRating,
  type BookRatings,
} from './bookRatingsApi';

/** The one cache entry every rating control observes. */
export const BOOK_RATINGS_KEY = ['book-ratings'] as const;

const NONE: BookRatings = {};

/** bookRatingsEnabled(), re-read when the plugin config settles (the Books list
 * can mount before /Cadence/Config has answered). */
export function useBookRatingsEnabled(): boolean {
  usePluginConfigHydrated();
  return bookRatingsEnabled();
}

/** Every rating the user has made, as one shared query — fetched only when the
 * server's plugin stores ratings; an empty map otherwise. */
export function useBookRatings(): BookRatings {
  const enabled = useBookRatingsEnabled();
  const q = useQuery({
    queryKey: BOOK_RATINGS_KEY,
    queryFn: getBookRatings,
    enabled,
    staleTime: 300_000,
  });
  return enabled ? (q.data ?? NONE) : NONE;
}

/** The user's stars for one book (0 = unrated). */
export function useBookRating(book: { id: string }): number {
  return useBookRatings()[book.id] ?? 0;
}

/**
 * Rate a book (1–5) or clear it (0). Optimistic: the cache flips at once so the
 * stars and every row agree, rolls back if the server says no — and says so
 * with a toast, never a silent revert.
 */
export function useRateBook(book: { id: string }): {
  rate: (stars: number) => void;
  busy: boolean;
} {
  const queryClient = useQueryClient();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: (stars: number) =>
      stars > 0 ? putBookRating(book.id, stars) : deleteBookRating(book.id),
    onMutate: async (stars: number) => {
      await queryClient.cancelQueries({ queryKey: BOOK_RATINGS_KEY });
      const previous = queryClient.getQueryData<BookRatings>(BOOK_RATINGS_KEY) ?? NONE;
      queryClient.setQueryData<BookRatings>(BOOK_RATINGS_KEY, withRating(previous, book.id, stars));
      return { previous };
    },
    onError: (_e, stars, context) => {
      queryClient.setQueryData(BOOK_RATINGS_KEY, context?.previous ?? NONE);
      toast(stars > 0 ? "Couldn't save your rating" : "Couldn't clear your rating");
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: BOOK_RATINGS_KEY }),
  });
  return {
    rate: (stars) => {
      tap();
      mutation.mutate(stars);
    },
    busy: mutation.isPending,
  };
}

/** The map with one book's stars set, or removed when 0. Pure. */
export function withRating(ratings: BookRatings, bookId: string, stars: number): BookRatings {
  const next: Record<string, number> = { ...ratings };
  if (stars > 0) next[bookId] = stars;
  else delete next[bookId];
  return next;
}
