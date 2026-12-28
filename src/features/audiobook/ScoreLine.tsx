import { Browser } from '@capacitor/browser';
import type { BookScore } from './bookScores';
import { formatRating, scoreAriaLabel, sourceLabel } from './formatScore';
import './bookScore.css';

/** The book page's score: "★ 4.5 · 12,345 ratings on Hardcover", the source
 * name a link to the book's page there (named every time — Hardcover's terms
 * ask that aggregate data be labelled as theirs). Opens in the system browser
 * on native (Capacitor Browser) and a new tab on the web. */
export function ScoreLine({ score }: { score: BookScore }) {
  const ratings = score.count === 1 ? '1 rating' : `${score.count.toLocaleString('en-US')} ratings`;
  return (
    <p className="cad-meta book-score book-score-line" data-testid="book-score-line">
      <span className="book-score__star" aria-hidden="true">
        ★
      </span>
      <span className="cad-sr-only">{scoreAriaLabel(score)}. </span>
      <span aria-hidden="true">
        {formatRating(score.rating)} · {ratings} on{' '}
      </span>
      <a
        className="book-score-line__source"
        href={score.url}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="book-score-source"
        onClick={(e) => {
          e.preventDefault();
          void Browser.open({ url: score.url }).catch(() => undefined);
        }}
      >
        {sourceLabel(score.source)}
      </a>
    </p>
  );
}
