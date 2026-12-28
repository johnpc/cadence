import { useEffect } from 'react';
import { useStore } from '../../lib/store';
import { StarRating } from './StarRating';
import { ratePromptStore } from './ratePromptStore';
import { useBookRating, useBookRatingsEnabled, useRateBook } from './useBookRatings';
import type { Book } from './groupBooks';
import './bookRatingBlock.css';

/** "Your rating" on a book's page: a kicker and five stars, saved per user on
 * the server (through the CadenceConfig plugin — absent that, nothing renders).
 * Right after the user marks the book finished and it has no rating yet, the
 * block steps forward once with a gentle "Rate it?" — a nudge, never a modal. */
export function BookRatingBlock({ book }: { book: Book }) {
  const enabled = useBookRatingsEnabled();
  const rating = useBookRating(book);
  const { rate, busy } = useRateBook(book);
  const prompted = useStore(ratePromptStore) === book.id && rating === 0;

  // A prompt belongs to this visit: leaving the page forgets it.
  useEffect(() => () => ratePromptStore.update((id) => (id === book.id ? null : id)), [book.id]);

  if (!enabled) return null;
  return (
    <section
      className={prompted ? 'book-rating book-rating--prompt' : 'book-rating'}
      data-testid="book-rating"
      aria-live="polite"
    >
      <span className="cad-kicker">{prompted ? 'Finished — rate it?' : 'Your rating'}</span>
      <StarRating
        value={rating}
        disabled={busy}
        onChange={(next) => {
          ratePromptStore.set(null);
          rate(next);
        }}
      />
      <span className="cad-meta book-rating__hint" data-testid="book-rating-hint">
        {rating > 0 ? `${rating} of 5 · pick the same star again to clear` : 'Only you see this'}
      </span>
    </section>
  );
}
