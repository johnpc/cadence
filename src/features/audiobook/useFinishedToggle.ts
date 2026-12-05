import { markPlayed, unmarkPlayed } from '../../lib/jellyfinPlayed';
import { bookProgress } from './bookProgress';
import type { Book } from './groupBooks';
import { useOptimisticFlag } from './useOptimisticFlag';

/**
 * Mark a whole book finished (every part played) or unfinished. On success the
 * row reads "Finished", leaves "Continue listening" and hides behind the Hide
 * finished chip at once (the book lists refresh).
 */
export function useFinishedToggle(book: Book) {
  const { on, toggle, busy } = useOptimisticFlag({
    key: book.id,
    serverValue: bookProgress(book).completed,
    apply: async (next) => {
      await Promise.all(book.parts.map((p) => (next ? markPlayed(p.Id) : unmarkPlayed(p.Id))));
    },
    failCopy: (next) => (next ? "Couldn't mark as finished" : "Couldn't mark as unfinished"),
  });
  return { finished: on, toggle, busy };
}
