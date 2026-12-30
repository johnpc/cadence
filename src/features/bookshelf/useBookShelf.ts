import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usePluginConfigHydrated } from '../../lib/pluginConfigHydration';
import { bookShelfEnabled } from '../../lib/runtimeConfig';
import { getSession } from '../../lib/sessionStore';
import { tap } from '../../lib/haptics';
import { useToast } from '../toast/useToast';
import type { Book } from '../audiobook/groupBooks';
import type { BookRatings } from '../audiobook/bookRatingsApi';
import {
  addManyToShelf,
  addToShelf,
  EMPTY_SHELF,
  getShelf,
  removeFromShelf,
  removePendingRequest,
  type PendingBook,
  type Shelf,
  type ShelfData,
} from './bookShelfApi';
import { isShelfSeeded, markShelfSeeded, seedCandidates, shelfSeededStore } from './shelfSeed';

/** The one cache entry every bookshelf control observes. */
export const BOOK_SHELF_KEY = ['book-shelf'] as const;

const NONE: Shelf = {};
const NO_PENDING: PendingBook[] = [];

/** bookShelfEnabled(), re-read when the plugin config settles (the Books tab
 * can mount before /Cadence/Config has answered). */
export function useBookShelfEnabled(): boolean {
  usePluginConfigHydrated();
  return bookShelfEnabled();
}

/** The user's bookshelf as one shared query — fetched only when the server's
 * plugin stores shelves; `null` while it is still loading (the Books tab must
 * not flash the empty-shelf invitation before the shelf has arrived). */
export function useBookShelf(): { shelf: Shelf; pending: PendingBook[]; ready: boolean } {
  const enabled = useBookShelfEnabled();
  const q = useQuery({
    queryKey: BOOK_SHELF_KEY,
    queryFn: getShelf,
    enabled,
    staleTime: 300_000,
  });
  if (!enabled) return { shelf: NONE, pending: NO_PENDING, ready: true };
  return {
    shelf: q.data?.shelf ?? NONE,
    pending: q.data?.pending ?? NO_PENDING,
    ready: q.data !== undefined || q.isError,
  };
}

/** The shelf data with one book added (stamped now) or removed. Pure. */
export function withShelved(
  data: ShelfData,
  bookId: string,
  shelved: boolean,
  now: string,
): ShelfData {
  const shelf: Record<string, string> = { ...data.shelf };
  if (shelved) shelf[bookId] = now;
  else delete shelf[bookId];
  return { ...data, shelf };
}

/** The shelf data without one pending request. Pure. */
export function withoutPending(data: ShelfData, title: string, author: string | null): ShelfData {
  return {
    ...data,
    pending: data.pending.filter((p) => !(p.Title === title && (p.Author ?? null) === author)),
  };
}

/**
 * Add a book to / remove it from your bookshelf. Optimistic: the cache flips at
 * once so every row and button agree, rolls back if the server says no — and
 * says so with a toast, never a silent revert.
 */
export function useShelfToggle(book: Pick<Book, 'id'>): {
  shelved: boolean;
  toggle: () => void;
  busy: boolean;
} {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { shelf } = useBookShelf();
  const shelved = book.id in shelf;
  const mutation = useMutation({
    mutationFn: (next: boolean) => (next ? addToShelf(book.id) : removeFromShelf(book.id)),
    onMutate: async (next: boolean) => {
      await queryClient.cancelQueries({ queryKey: BOOK_SHELF_KEY });
      const previous = queryClient.getQueryData<ShelfData>(BOOK_SHELF_KEY) ?? EMPTY_SHELF;
      queryClient.setQueryData<ShelfData>(
        BOOK_SHELF_KEY,
        withShelved(previous, book.id, next, new Date().toISOString()),
      );
      return { previous };
    },
    onError: (_e, next, context) => {
      queryClient.setQueryData(BOOK_SHELF_KEY, context?.previous ?? EMPTY_SHELF);
      toast(next ? "Couldn't add it to your bookshelf" : "Couldn't remove it from your bookshelf");
    },
    onSuccess: (_r, next) =>
      toast(next ? 'Added to your bookshelf' : 'Removed from your bookshelf'),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: BOOK_SHELF_KEY }),
  });
  return {
    shelved,
    toggle: () => {
      tap();
      mutation.mutate(!shelved);
    },
    busy: mutation.isPending,
  };
}

/**
 * Seed a brand-new bookshelf, once per user on this device, with the books
 * already started, finished, hearted or rated before the shelf existed — so a
 * reader's history is on the shelf from day one, and nothing a reader later
 * removes on purpose comes back. Runs only once the library AND the shelf
 * have both arrived.
 */
export function useShelfSeed(books: Book[], ratings: BookRatings, libraryReady: boolean): void {
  const queryClient = useQueryClient();
  const enabled = useBookShelfEnabled();
  const { shelf, ready } = useBookShelf();
  const userId = getSession()?.userId ?? '';
  useEffect(() => {
    if (!enabled || !ready || !libraryReady || !userId || isShelfSeeded(userId)) return;
    const ids = seedCandidates(books, shelf, ratings);
    markShelfSeeded(userId);
    if (ids.length === 0) return;
    void addManyToShelf(ids)
      .then((stored) =>
        queryClient.setQueryData<ShelfData>(BOOK_SHELF_KEY, (d) => ({
          shelf: stored,
          pending: d?.pending ?? [],
        })),
      )
      .catch(() => shelfSeedFailed(userId));
  }, [enabled, ready, libraryReady, userId, books, shelf, ratings, queryClient]);
}

/**
 * Withdraw a pending request ("not coming after all"). Optimistic: the row goes
 * at once, comes back with a toast if the server refuses.
 */
export function useRemovePending(): { remove: (p: PendingBook) => void; busy: boolean } {
  const queryClient = useQueryClient();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: (p: PendingBook) => removePendingRequest(p.Title, p.Author),
    onMutate: async (p: PendingBook) => {
      await queryClient.cancelQueries({ queryKey: BOOK_SHELF_KEY });
      const previous = queryClient.getQueryData<ShelfData>(BOOK_SHELF_KEY) ?? EMPTY_SHELF;
      queryClient.setQueryData<ShelfData>(
        BOOK_SHELF_KEY,
        withoutPending(previous, p.Title, p.Author),
      );
      return { previous };
    },
    onError: (_e, _p, context) => {
      queryClient.setQueryData(BOOK_SHELF_KEY, context?.previous ?? EMPTY_SHELF);
      toast("Couldn't remove the request");
    },
    onSuccess: () => toast('Removed from your requests'),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: BOOK_SHELF_KEY }),
  });
  return {
    remove: (p) => {
      tap();
      mutation.mutate(p);
    },
    busy: mutation.isPending,
  };
}

/** A failed seed must try again next visit: forget that this user was seeded. */
function shelfSeedFailed(userId: string): void {
  shelfSeededStore.set(shelfSeededStore.get().filter((u) => u !== userId));
}
