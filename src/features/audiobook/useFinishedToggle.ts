import { markPlayed, unmarkPlayed } from '../../lib/jellyfinPlayed';
import { bookProgress } from './bookProgress';
import type { Book } from './groupBooks';
import { useOptimisticFlag } from './useOptimisticFlag';
import { ratePromptStore } from './ratePromptStore';

/**
 * Mark a whole book finished (every part played) or unfinished. On success the
 * row reads "Finished", leaves "Continue listening" and hides behind the Hide
 * finished chip at once (the book lists refresh). Finishing also asks the
 * book's page to invite a rating (ratePromptStore) — a nudge the page shows
 * once, only while the book is unrated.
 */
export function useFinishedToggle(book: Book) {
  const { on, toggle, busy } = useOptimisticFlag({
    key: book.id,
    serverValue: bookProgress(book).completed,
    apply: async (next) => {
      await Promise.all(book.parts.map((p) => (next ? markPlayed(p.Id) : unmarkPlayed(p.Id))));
      // Finishing invites a rating on THIS book; un-finishing withdraws only its own
      // invitation, never another book's.
      ratePromptStore.update((id) => (next ? book.id : id === book.id ? null : id));
    },
    failCopy: (next) => (next ? "Couldn't mark as finished" : "Couldn't mark as unfinished"),
  });
  return { finished: on, toggle, busy };
}
