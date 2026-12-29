import { ArtistCard, type AddActions } from './ArtistCard';
import { DiscoverAlbumCard } from './DiscoverAlbumCard';
import { CardRow, DiscoverShelf } from './DiscoverShelf';
import { PlaylistCard, type FollowActions } from './PlaylistCard';
import { useDiscoverPlaylists, useNewReleases, useTrending } from './discoverQueries';

/** "Trending on Deezer": a row of artists and a row of albums, each decorated
 * with where it stands on Cadence. */
export function TrendingSection({ add }: { add: AddActions }) {
  const q = useTrending();
  const artists = q.data?.Artists ?? [];
  const albums = q.data?.Albums ?? [];
  return (
    <DiscoverShelf
      title="Trending on Deezer"
      state={q}
      isEmpty={artists.length === 0 && albums.length === 0}
      emptyTitle="Deezer isn’t answering right now"
      emptyMessage="Trending artists and albums will show up when it’s back."
      testId="discover-trending"
    >
      {artists.length > 0 && (
        <CardRow label="Artists" testId="discover-trending-artists">
          {artists.map((a) => (
            <ArtistCard key={a.DeezerId} artist={a} context="trending" add={add} />
          ))}
        </CardRow>
      )}
      {albums.length > 0 && (
        <CardRow label="Albums" testId="discover-trending-albums">
          {albums.map((a) => (
            <DiscoverAlbumCard key={a.DeezerId} album={a} context="trending" add={add} />
          ))}
        </CardRow>
      )}
    </DiscoverShelf>
  );
}

/** "New from artists you like": recent releases from the caller's favourite
 * artists. Says how to get some when the user hasn't liked any artist yet. */
export function NewReleasesSection({ add }: { add: AddActions }) {
  const q = useNewReleases();
  const albums = q.data?.Albums ?? [];
  const noFavorites = q.data?.FollowedArtists === 0;
  return (
    <DiscoverShelf
      title="New from artists you like"
      state={q}
      isEmpty={albums.length === 0}
      emptyTitle={noFavorites ? 'Like some artists to see new releases' : 'Nothing new just yet'}
      emptyMessage={
        noFavorites
          ? 'Tap the heart on an artist and their new albums land here.'
          : 'New albums from the artists you like show up here for 90 days.'
      }
      testId="discover-new-releases"
    >
      <CardRow testId="discover-new-releases-row">
        {albums.map((a) => (
          <DiscoverAlbumCard key={a.DeezerId} album={a} context="new" add={add} />
        ))}
      </CardRow>
    </DiscoverShelf>
  );
}

/** "Playlists to follow": Deezer's charted playlists (each card learns its
 * coverage as it scrolls into view). */
export function PlaylistsSection({ follow }: { follow: FollowActions }) {
  const q = useDiscoverPlaylists('');
  const playlists = q.data ?? [];
  return (
    <DiscoverShelf
      title="Playlists to follow"
      subtitle="Follow one and it lands in Your Library, kept in sync with Deezer."
      state={q}
      isEmpty={playlists.length === 0}
      emptyTitle="No playlists right now"
      emptyMessage="Deezer’s charts will show up here when it’s back."
      testId="discover-playlists"
    >
      <CardRow testId="discover-playlists-row">
        {playlists.map((p) => (
          <PlaylistCard key={p.DeezerId} playlist={p} follow={follow} />
        ))}
      </CardRow>
    </DiscoverShelf>
  );
}
