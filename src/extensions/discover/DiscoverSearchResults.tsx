import { isExtensionEnabled } from '../flags';
import { ArtistCard, type AddActions } from './ArtistCard';
import { CardRow, DiscoverShelf } from './DiscoverShelf';
import { PlaylistCard, type FollowActions } from './PlaylistCard';
import { useDiscoverArtistSearch, useDiscoverPlaylists } from './discoverQueries';

/** What a Discover search finds: artists to add (Lidarr, decorated with their
 * on-Cadence status — only where the Lidarr proxy is on) and Deezer playlists
 * to follow. Each section carries its own load/empty state. */
export function DiscoverSearchResults({
  query,
  add,
  follow,
}: {
  query: string;
  add: AddActions;
  follow: FollowActions;
}) {
  const canAdd = isExtensionEnabled('requests');
  const artists = useDiscoverArtistSearch(query);
  const playlists = useDiscoverPlaylists(query);
  return (
    <div data-testid="discover-results">
      {canAdd && (
        <DiscoverShelf
          title="Artists"
          state={artists}
          isEmpty={(artists.data ?? []).length === 0}
          emptyTitle={`No artists match “${query}”`}
          emptyMessage="Try a different spelling."
          testId="discover-artist-results"
        >
          <CardRow testId="discover-artist-results-row">
            {(artists.data ?? []).map((a) => (
              <ArtistCard key={a.DeezerId} artist={a} context="search" add={add} />
            ))}
          </CardRow>
        </DiscoverShelf>
      )}
      <DiscoverShelf
        title="Playlists"
        state={playlists}
        isEmpty={(playlists.data ?? []).length === 0}
        emptyTitle={`No Deezer playlists match “${query}”`}
        emptyMessage="Try an artist, a mood or a genre."
        testId="discover-playlist-results"
      >
        <CardRow testId="discover-playlist-results-row">
          {(playlists.data ?? []).map((p) => (
            <PlaylistCard key={p.DeezerId} playlist={p} follow={follow} />
          ))}
        </CardRow>
      </DiscoverShelf>
    </div>
  );
}
