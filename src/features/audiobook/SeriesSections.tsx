import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useIonViewDidEnter } from '@ionic/react';
import { BookRow } from './BookRow';
import type { Book } from './groupBooks';
import { buildSeriesIndex, seriesCountLabel, type SeriesResolver } from './seriesIndex';
import './seriesSections.css';

/** The Books list in its "By series" view: one section per series (its name as
 * the headline, a count beside it), members in reading order with their
 * position badge and short title, then every standalone book under its own
 * heading. `focus` names a series to scroll into view once (the detail page's
 * "Book 2 of …" line lands here). */
export function SeriesSections({
  books,
  seriesOf,
  focus,
  onFocused,
}: {
  books: Book[];
  seriesOf: SeriesResolver;
  /** A series to scroll into view (matched like grouping: case-insensitively). */
  focus?: string | null;
  /** Called once the focused series has been scrolled to after the page has
   * settled — the parent then drops the focus so it is not a sticky jump. */
  onFocused?: () => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const index = useMemo(() => buildSeriesIndex(books, seriesOf), [books, seriesOf]);
  const target = focus
    ? index.series.find((g) => g.name.toLowerCase() === focus.toLowerCase())?.name
    : undefined;
  const scrollToFocus = useCallback((): boolean => {
    if (!target) return false;
    list.current
      ?.querySelector<HTMLElement>(`[data-series-section="${CSS.escape(target)}"]`)
      ?.scrollIntoView({ block: 'start' });
    return true;
  }, [target]);
  // Scroll when the focus lands (already on the tab) AND once the page
  // transition has finished (arriving from a book's page: the list is laid out
  // mid-animation when the effect runs, and the first scroll lands off target).
  // Whichever of the two runs on a SETTLED page consumes the focus: normally the
  // did-enter one; on a cold deep link the page enters before the library has
  // loaded, so the effect that follows the data is the one that lands it.
  const settled = useRef(false);
  useEffect(() => {
    if (scrollToFocus() && settled.current) onFocused?.();
  }, [scrollToFocus, onFocused]);
  useIonViewDidEnter(() => {
    settled.current = true;
    if (scrollToFocus()) onFocused?.();
  }, [scrollToFocus, onFocused]);

  return (
    <div ref={list} data-testid="series-sections">
      {index.series.map((group) => (
        <section
          key={group.name}
          className="series-section"
          data-series-section={group.name}
          data-testid="series-section"
        >
          <div className="series-section__heading">
            <h2 className="cad-headline" data-testid="series-section-name">
              {group.name}
            </h2>
            <span className="cad-meta" data-testid="series-section-count">
              {seriesCountLabel(group)}
            </span>
          </div>
          {group.members.map((m) => (
            <BookRow key={m.book.id} book={m.book} position={m.position} title={m.title} />
          ))}
        </section>
      ))}
      {index.standalone.length > 0 && (
        <section className="series-section" data-testid="series-standalone">
          <div className="series-section__heading">
            <h2 className="cad-headline">Standalone</h2>
            <span className="cad-meta">
              {index.standalone.length === 1 ? '1 book' : `${index.standalone.length} books`}
            </span>
          </div>
          {index.standalone.map((book) => (
            <BookRow key={book.id} book={book} />
          ))}
        </section>
      )}
    </div>
  );
}
