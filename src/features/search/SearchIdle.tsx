import { RecentSearches } from './RecentSearches';
import { GenreTiles } from '../genre/GenreTiles';
import type { RecentItem } from './recentSearchStore';

/** The Search screen before anything is typed: recent searches, then "Browse
 * all" genres. In Offline mode the genres (server pages) give way to a line
 * saying what search covers — the songs downloaded to this device. */
export function SearchIdle({
  recents,
  onClear,
  onRemove,
  offline,
}: {
  recents: RecentItem[];
  onClear: () => void;
  onRemove: (id: string) => void;
  offline: boolean;
}) {
  return (
    <>
      <RecentSearches recents={recents} onClear={onClear} onRemove={onRemove} />
      {offline ? (
        <p className="search__offline-note cad-meta" data-testid="search-offline-idle">
          Offline — search looks through the songs downloaded to this device.
        </p>
      ) : (
        <GenreTiles />
      )}
    </>
  );
}
