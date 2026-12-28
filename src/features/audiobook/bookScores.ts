import type { BookScoreEntry, BookScoresResponse, ScoreSource } from './bookScoresApi';

/** A book's community score, as the UI consumes it. */
export interface BookScore {
  /** Average rating, 0–5. */
  rating: number;
  /** How many ratings the average rests on. */
  count: number;
  source: ScoreSource;
  /** The book's page on the source's site. */
  url: string;
}

/** Scores keyed by part item id (the plugin lists every part of a book). */
export type ScoreIndex = ReadonlyMap<string, BookScore>;

export const EMPTY_SCORES: ScoreIndex = new Map();

function fromEntry(e: BookScoreEntry): BookScore | null {
  if (!(e.Rating > 0) || !(e.Count > 0)) return null;
  const source: ScoreSource = e.Source === 'hardcover' ? 'hardcover' : 'openlibrary';
  return { rating: e.Rating, count: e.Count, source, url: e.Url };
}

/** Index the plugin's response by item id, dropping entries without a real
 * rating (a 0 would read as "half a star", not "unknown"). Pure. */
export function indexScores(res: BookScoresResponse): ScoreIndex {
  const map = new Map<string, BookScore>();
  for (const e of res.Scores ?? []) {
    const score = fromEntry(e);
    if (score) map.set(e.ItemId, score);
  }
  return map;
}

/** A book's score: by its representative part first, else any part (the
 * plugin and the client group parts the same way, but a stale cache may key a
 * book by a different part). */
export function scoreOf(
  index: ScoreIndex,
  book: { book: { Id: string }; parts: { Id: string }[] },
): BookScore | null {
  const direct = index.get(book.book.Id);
  if (direct) return direct;
  for (const part of book.parts) {
    const hit = index.get(part.Id);
    if (hit) return hit;
  }
  return null;
}
