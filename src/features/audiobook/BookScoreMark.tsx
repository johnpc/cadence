import type { BookScore } from './bookScores';
import { formatRating, scoreAriaLabel } from './formatScore';
import './bookScore.css';

/** The compact "★ 4.3" on a book row's meta line. The full story (source, how
 * many readers) is the tooltip / accessible name; the book page spells it out. */
export function BookScoreMark({ score }: { score: BookScore }) {
  const label = scoreAriaLabel(score);
  return (
    <span className="book-score" data-testid="book-score" title={label} aria-label={label}>
      <span className="book-score__star" aria-hidden="true">
        ★
      </span>
      {formatRating(score.rating)}
    </span>
  );
}
