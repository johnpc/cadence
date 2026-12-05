import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { tap } from '../../lib/haptics';
import { useToast } from '../toast/useToast';

/** Every list that shows a book's per-user state or depends on it: the library
 * (progress labels, Hide finished, Want to read), and the two highlight queries
 * (a finished book is no longer resumable; a favorite's UserData changed). */
export const BOOK_QUERY_KEYS: readonly unknown[][] = [
  ['audiobooks'],
  ['audiobooks-resumable'],
  ['audiobooks-favorites'],
];

/**
 * One per-user boolean on a book (finished, want to read), kept on the server.
 * Seeds from `serverValue`, flips optimistically, refreshes the book lists on
 * success, and on failure rolls back AND toasts — a silent revert would leave
 * the user unsure whether it took. `key` re-seeds the control when the book
 * under it changes (a mounted control across navigations).
 */
export function useOptimisticFlag({
  key,
  serverValue,
  apply,
  failCopy,
}: {
  key: string;
  serverValue: boolean;
  apply: (next: boolean) => Promise<void>;
  failCopy: (next: boolean) => string;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [on, setOn] = useState(serverValue);

  useEffect(() => setOn(serverValue), [key, serverValue]);

  const mutation = useMutation({
    mutationFn: apply,
    onMutate: (next: boolean) => setOn(next),
    onError: (_e, next) => {
      setOn(!next);
      toast(failCopy(next));
    },
    onSuccess: () => {
      for (const k of BOOK_QUERY_KEYS) void queryClient.invalidateQueries({ queryKey: k });
    },
  });

  return {
    on,
    toggle: () => {
      tap();
      mutation.mutate(!on);
    },
    busy: mutation.isPending,
  };
}
