import type { ScoreSource } from './bookScoresApi';
import type { BookScore } from './bookScores';

/** "4.3" — one decimal everywhere (a second decimal is false precision on a reader average). */
export function formatRating(rating: number, digits: 1 | 2 = 1): string {
  return rating.toFixed(digits);
}

/** A compact ratings count for a row: 345 · 12k · 1.2M. */
export function formatCount(count: number): string {
  if (count >= 1_000_000) return `${trimZero((count / 1_000_000).toFixed(1))}M`;
  if (count >= 1_000) return `${trimZero((count / 1_000).toFixed(count < 10_000 ? 1 : 0))}k`;
  return String(count);
}

function trimZero(s: string): string {
  return s.endsWith('.0') ? s.slice(0, -2) : s;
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
