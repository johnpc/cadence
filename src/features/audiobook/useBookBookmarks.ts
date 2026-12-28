import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usePluginConfigHydrated } from '../../lib/pluginConfigHydration';
import { bookBookmarksEnabled } from '../../lib/runtimeConfig';
import { useToast } from '../toast/useToast';
import {
  deleteBookBookmark,
  getBookBookmarks,
  patchBookmarkNote,
  postBookBookmark,
  type BookmarkRecord,
  type NewBookmark,
} from './bookBookmarksApi';
import { sortBookmarks } from './bookmarkText';

/** The cache entry for one book's bookmarks (every list and count reads it). */
export const bookBookmarksKey = (bookId: string) => ['book-bookmarks', bookId] as const;

const NONE: BookmarkRecord[] = [];
let pendingSeq = 0;

/** bookBookmarksEnabled(), re-read when the plugin config settles (a page can
 * mount before /Cadence/Config has answered). */
export function useBookBookmarksEnabled(): boolean {
  usePluginConfigHydrated();
  return bookBookmarksEnabled();
}

/** One book's bookmarks in listening order — fetched only when the server's
 * plugin stores bookmarks and a book is given; an empty list otherwise. */
export function useBookBookmarks(bookId: string | null): BookmarkRecord[] {
  const enabled = useBookBookmarksEnabled() && bookId !== null;
  const q = useQuery({
    queryKey: bookBookmarksKey(bookId ?? ''),
    queryFn: () => getBookBookmarks(bookId ?? ''),
    enabled,
    staleTime: 300_000,
    select: sortBookmarks,
  });
  return enabled ? (q.data ?? NONE) : NONE;
}

/** A pending bookmark as the list shows it before the server answers. */
function placeholder(bookId: string, input: NewBookmark): BookmarkRecord {
  pendingSeq += 1;
  return {
    Id: `pending-${pendingSeq}`,
    ItemId: bookId,
    PartId: input.PartId,
    PositionSeconds: input.PositionSeconds,
    GlobalSeconds: input.GlobalSeconds,
    Chapter: input.Chapter,
    Note: input.Note ?? null,
    CreatedAt: new Date().toISOString(),
  };
}

/**
 * Change one book's bookmarks. `add` resolves to the stored record (null when
 * the server refused — a toast says so) so the caller can offer "Add note" on
 * it; `setNote` resolves false on failure so an editor can stay open with the
 * text intact; `remove` is optimistic and rolls back with a toast. Every write
 * keeps the one cache entry in step, so the list, the count and the player agree.
 */
export function useBookmarkMutations(bookId: string | null): {
  add: (input: NewBookmark) => Promise<BookmarkRecord | null>;
  setNote: (id: string, note: string) => Promise<boolean>;
  remove: (id: string) => void;
} {
  const queryClient = useQueryClient();
  const toast = useToast();
  const key = bookBookmarksKey(bookId ?? '');
  const patch = useCallback(
    (fn: (list: BookmarkRecord[]) => BookmarkRecord[]) =>
      queryClient.setQueryData<BookmarkRecord[]>(key, (list) => fn(list ?? NONE)),
    [queryClient, key],
  );

  const adding = useMutation({
    mutationFn: (input: NewBookmark) => postBookBookmark(bookId ?? '', input),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: key });
      const temp = placeholder(bookId ?? '', input);
      patch((list) => [...list, temp]);
      return { temp };
    },
    onSuccess: (saved, _input, context) =>
      patch((list) => list.map((b) => (b.Id === context.temp.Id ? saved : b))),
    onError: (_e, _input, context) => {
      patch((list) => list.filter((b) => b.Id !== context?.temp.Id));
      toast("Couldn't save the bookmark");
    },
  });

  const noting = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) =>
      patchBookmarkNote(bookId ?? '', id, note),
    onSuccess: (saved) => patch((list) => list.map((b) => (b.Id === saved.Id ? saved : b))),
    onError: () => toast("Couldn't save the note"),
  });

  const removing = useMutation({
    mutationFn: (id: string) => deleteBookBookmark(bookId ?? '', id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<BookmarkRecord[]>(key) ?? NONE;
      patch((list) => list.filter((b) => b.Id !== id));
      return { previous };
    },
    onError: (_e, _id, context) => {
      queryClient.setQueryData(key, context?.previous ?? NONE);
      toast("Couldn't delete the bookmark");
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: key }),
  });

  return {
    add: (input) => adding.mutateAsync(input).catch(() => null),
    setNote: (id, note) =>
      noting.mutateAsync({ id, note }).then(
        () => true,
        () => false,
      ),
    remove: (id) => removing.mutate(id),
  };
}
