import { useMutation, useQueryClient } from '@tanstack/react-query';
import { markPlayed } from '../../lib/jellyfinPlayed';
import { useToast } from '../toast/useToast';
import { finishedInstant } from './finishedDate';
import type { Book } from './groupBooks';
import { BOOK_QUERY_KEYS } from './useOptimisticFlag';

/** What became of a picked day: sent to the server, or refused up front. */
export type FinishedDayOutcome = 'saved' | 'rejected';

/**
 * Change WHEN a finished book was finished. Re-marks every part played with the
 * chosen day (Jellyfin keeps the date as each part's LastPlayedDate — the one
 * place the reading log reads it from), then refreshes the book lists so the
 * row's date and its place in the log follow. No optimistic flip: the date is
 * read back from the server, and a failure toasts (the lists still refresh, so
 * a half-applied change shows what the server now holds). A day in the future
 * or not a real day is refused up front — `rejected` — without touching the
 * server, so the prompt can stay open for a correction.
 */
export function useFinishedDate(book: Book): { setDay: (day: string) => FinishedDayOutcome } {
  const queryClient = useQueryClient();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: async (instant: string) => {
      await Promise.all(book.parts.map((p) => markPlayed(p.Id, instant)));
    },
    // Refresh on settle, not only on success: a partial failure (some parts
    // re-stamped, one refused) must still show the server's truth, not a stale list.
    onSettled: () => {
      for (const k of BOOK_QUERY_KEYS) void queryClient.invalidateQueries({ queryKey: k });
    },
    onError: () => toast("Couldn't change the finish date"),
  });
  return {
    setDay: (day) => {
      const instant = finishedInstant(day);
      if (!instant) {
        toast("A finish date can't be in the future");
        return 'rejected';
      }
      mutation.mutate(instant);
      return 'saved';
    },
  };
}
