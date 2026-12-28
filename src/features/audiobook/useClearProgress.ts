import { useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { unmarkPlayed } from '../../lib/jellyfinPlayed';
import { forgetProgressCleared, noteProgressCleared } from '../../lib/progressGuard';
import { usePlayer } from '../player/usePlayer';
import { useToast } from '../toast/useToast';
import type { Book } from './groupBooks';
import { BOOK_QUERY_KEYS } from './useOptimisticFlag';

/**
 * Put a book back to "never started": every part's saved position and played
 * flag are reset, so it leaves Continue listening without counting as finished.
 * (Jellyfin's unmark-played call resets both.) If the player is holding the book
 * — the usual case after an accidental tap — it is stopped first, or its next
 * position save would bring the book right back (see progressGuard).
 */
export function useClearProgress(book: Book): () => Promise<void> {
  const player = usePlayer();
  const queryClient = useQueryClient();
  const toast = useToast();
  const loaded = book.parts.find((p) => p.Id === player.current?.Id)?.Id;

  const refresh = () => {
    for (const k of BOOK_QUERY_KEYS) void queryClient.invalidateQueries({ queryKey: k });
  };

  const { mutateAsync } = useMutation({
    mutationFn: async () => {
      if (loaded) {
        noteProgressCleared(loaded, () => unmarkPlayed(loaded).then(refresh));
        player.stop();
      }
      await Promise.all(book.parts.map((p) => unmarkPlayed(p.Id)));
    },
    onSuccess: refresh,
    onError: () => {
      if (loaded) forgetProgressCleared(loaded);
      toast("Couldn't clear progress");
    },
  });

  // The failure is already on screen as a toast; callers only wait for the end.
  return useCallback(() => mutateAsync().catch(() => undefined), [mutateAsync]);
}
