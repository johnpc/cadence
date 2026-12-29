import { IonSearchbar } from '@ionic/react';
import { useEffect, useState } from 'react';
import { Redirect, useLocation } from 'react-router-dom';
import { BarPage } from '../../components/barPage/BarPage';
import { isExtensionEnabled } from '../flags';
import { DownloadQueue } from '../requests/DownloadQueue';
import { BooksEntryCard } from './books/BooksEntryCard';
import { discoverBooksPath } from './discoverPaths';
import { DiscoverSearchResults } from './DiscoverSearchResults';
import { NewReleasesSection, PlaylistsSection, TrendingSection } from './DiscoverSections';
import { queryFromSearch } from './discoverPaths';
import { isSearchable, useSettledQuery } from './discoverQueries';
import { useAddToCadence } from './useAddToCadence';
import { useFollowPlaylist } from './useFollowPlaylist';
import './discover.css';

/** Discover — the tab for everything NOT on Cadence yet: search anything to add,
 * see what's being added, new releases from artists you like, Deezer playlists
 * to follow (kept in sync as songs arrive) and what's trending on Deezer. Every
 * card says where it stands with Cadence and offers one action. The Lidarr and
 * Deezer actions each show only where that extension is on; the books half
 * (Discover books) gets an entry card up top — and is the whole tab on a server
 * that offers books but no music acquisition. */
export function Discover() {
  const fromLink = queryFromSearch(useLocation().search);
  const music = isExtensionEnabled('discover');
  const books = isExtensionEnabled('bookDiscover');
  const [query, setQuery] = useState(fromLink);
  // A later deep link into an already-mounted tab re-fills the box.
  useEffect(() => {
    if (fromLink) setQuery(fromLink);
  }, [fromLink]);
  const settled = useSettledQuery(query);
  const add = useAddToCadence();
  const follow = useFollowPlaylist();
  if (!music && books) return <Redirect to={discoverBooksPath()} />;
  return (
    <BarPage kind="tab-root" title="Discover">
      <div className="discover__search">
        <IonSearchbar
          value={query}
          debounce={0}
          placeholder="Search anything to add to Cadence"
          onIonInput={(e) => setQuery(e.detail.value ?? '')}
          data-testid="discover-search"
        />
      </div>
      <p className="discover__hint cad-meta" data-testid="discover-hint">
        Artists and playlists not on Cadence yet can be added here. Your Library is what you’ve
        saved.
      </p>
      <div className="discover__body" data-testid="discover">
        {isSearchable(settled) ? (
          <DiscoverSearchResults query={settled} add={add} follow={follow} />
        ) : (
          <>
            {books && <BooksEntryCard />}
            <DownloadQueue />
            <NewReleasesSection add={add} />
            <PlaylistsSection follow={follow} />
            <TrendingSection add={add} />
          </>
        )}
      </div>
    </BarPage>
  );
}
