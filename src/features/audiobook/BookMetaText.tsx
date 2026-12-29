import type { BookScore } from './bookScores';
import { BookScoreMark } from './BookScoreMark';

/** The ellipsizing text of a book row's meta line: "Author · ★ 4.3 · 10h 30m ·
 * 3 parts · 42% · 3h left" — each piece only when it has something to say. The
 * community score (BookScoreMark) sits right after the author and the book's
 * length right after that, before the counts, so both survive a narrow row
 * longer than the progress does. */
export function BookMetaText({
  author,
  score,
  length = null,
  parts,
  progressLabel,
}: {
  author: string;
  score: BookScore | null;
  /** "10h 30m" (bookLength.audioLengthLabel), or null when no part has a run time. */
  length?: string | null;
  parts: number;
  progressLabel: string | null;
}) {
  const lead = Boolean(author || score);
  return (
    <span className="book-row__meta-text">
      {author}
      {score && (
        <>
          {author && ' · '}
          <BookScoreMark score={score} />
        </>
      )}
      {length && (
        <span data-testid="book-row-length">
          {lead && ' · '}
          {length}
        </span>
      )}
      {parts > 1 && ` · ${parts} parts`}
      {progressLabel && <> · {progressLabel}</>}
    </span>
  );
}
