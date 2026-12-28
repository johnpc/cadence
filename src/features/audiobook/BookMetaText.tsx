import type { BookScore } from './bookScores';
import { BookScoreMark } from './BookScoreMark';

/** The ellipsizing text of a book row's meta line: "Author · ★ 4.3 · 3 parts ·
 * 42% · 3h left" — each piece only when it has something to say. The community
 * score (BookScoreMark) sits right after the author, before the counts, so it
 * survives a narrow row longer than the progress does. */
export function BookMetaText({
  author,
  score,
  parts,
  progressLabel,
}: {
  author: string;
  score: BookScore | null;
  parts: number;
  progressLabel: string | null;
}) {
  return (
    <span className="book-row__meta-text">
      {author}
      {score && (
        <>
          {author && ' · '}
          <BookScoreMark score={score} />
        </>
      )}
      {parts > 1 && ` · ${parts} parts`}
      {progressLabel && <> · {progressLabel}</>}
    </span>
  );
}
