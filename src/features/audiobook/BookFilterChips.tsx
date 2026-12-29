import '../search/searchFilters.css';
import type { BookFilter } from './bookFilterStore';

const FILTERS: { value: BookFilter; label: string; needsReadAlong?: boolean }[] = [
  { value: 'all', label: 'All' },
  { value: 'wanted', label: 'Want to read' },
  { value: 'reading', label: 'Reading' },
  { value: 'finished', label: 'Finished' },
  { value: 'readalong', label: 'Read along', needsReadAlong: true },
];

function chipClass(on: boolean): string {
  return on ? 'search-filters__chip search-filters__chip--on' : 'search-filters__chip';
}

/** The chips atop the Books tab (same chips as Your Library): one view — All,
 * the Want to read shortlist, Reading (under way), Finished (the reading log), or (when a
 * Storyteller bridge has books ready) Read along — plus a Hide finished toggle
 * that drops books with every part played from both sections. Hide finished is
 * meaningless in the Finished view, so it steps aside there. */
export function BookFilterChips({
  filter,
  onChange,
  readAlongAvailable,
  hideFinished,
  onHideFinished,
}: {
  filter: BookFilter;
  onChange: (filter: BookFilter) => void;
  readAlongAvailable: boolean;
  hideFinished: boolean;
  onHideFinished: (hide: boolean) => void;
}) {
  return (
    <div className="search-filters" role="group" aria-label="Filter books">
      {FILTERS.filter((f) => readAlongAvailable || !f.needsReadAlong).map((f) => (
        <button
          key={f.value}
          type="button"
          className={chipClass(filter === f.value)}
          aria-pressed={filter === f.value}
          data-testid={`book-filter-${f.value}`}
          onClick={() => onChange(f.value)}
        >
          {f.label}
        </button>
      ))}
      {filter !== 'finished' && (
        <button
          type="button"
          className={chipClass(hideFinished)}
          aria-pressed={hideFinished}
          data-testid="book-filter-hide-finished"
          onClick={() => onHideFinished(!hideFinished)}
        >
          Hide finished
        </button>
      )}
    </div>
  );
}
