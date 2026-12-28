import type { ScoreSource } from './bookScoresApi';
import type { BookScore } from './bookScores';

/** "4.3" — one decimal everywhere (a second decimal is false precision on a reader average). */
export function formatRating(rating: number): string {
  return rating.toFixed(1);
}

/** The source as the UI names it. */
export function sourceLabel(source: ScoreSource): string {
  return source === 'hardcover' ? 'Hardcover' : 'Open Library';
}

/** The full-sentence label for assistive tech / tooltips:
 * "Hardcover rating 4.3 from 12,345 readers". */
export function scoreAriaLabel(score: BookScore): string {
  const readers = score.count === 1 ? '1 reader' : `${score.count.toLocaleString('en-US')} readers`;
  return `${sourceLabel(score.source)} rating ${formatRating(score.rating)} from ${readers}`;
}
