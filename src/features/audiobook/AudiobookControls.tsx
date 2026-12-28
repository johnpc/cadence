import { IonSearchbar, IonSelect, IonSelectOption } from '@ionic/react';
import { bookSortOptions, type BookSort } from './sortBooks';
import './audiobookControls.css';

/** The Audiobooks tools row: a "Find an audiobook" box and a sort selector
 * (A–Z / Recently added / Recently played / Your rating / Top rated — the last two
 * only when the server stores ratings / serves scores). Mirrors LikedSongsControls. */
export function AudiobookControls({
  query,
  onQuery,
  sort,
  onSort,
  sorts = bookSortOptions(false),
}: {
  query: string;
  onQuery: (q: string) => void;
  sort: BookSort;
  onSort: (s: BookSort) => void;
  /** The sorts this server offers (bookSortOptions); without ratings by default. */
  sorts?: { value: BookSort; label: string }[];
}) {
  return (
    <div className="ab-tools">
      <IonSearchbar
        className="ab-tools__search"
        value={query}
        onIonInput={(e) => onQuery(e.detail.value ?? '')}
        placeholder="Find an audiobook"
        data-testid="audiobook-search"
      />
      <IonSelect
        className="ab-tools__sort"
        value={sort}
        interface="popover"
        aria-label="Sort audiobooks"
        data-testid="audiobook-sort"
        onIonChange={(e) => onSort(e.detail.value as BookSort)}
      >
        {sorts.map((s) => (
          <IonSelectOption key={s.value} value={s.value}>
            {s.label}
          </IonSelectOption>
        ))}
      </IonSelect>
    </div>
  );
}
