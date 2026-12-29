import { formatPosition } from './seriesIndex';

/** A book row's title line: the title, led by a "#2" badge when the row sits
 * under a series heading (the By series view) and knows its position. */
export function BookRowTitle({ title, position }: { title: string; position: number | null }) {
  return (
    <span className="track-row__title">
      {position !== null && (
        <span className="book-row__position" data-testid="book-position">
          {formatPosition(position)}
        </span>
      )}
      {title}
    </span>
  );
}
