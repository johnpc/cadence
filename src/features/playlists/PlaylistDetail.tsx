import { IonBackButton } from '@ionic/react';
import { BarPage } from '../../components/barPage/BarPage';
import { useParams } from 'react-router-dom';
import { LoadState } from '../../components/LoadState';
import { TrackListSkeleton } from '../../components/Skeleton';
import { PlaylistHeader } from './PlaylistHeader';
import { PlaylistTracks } from './PlaylistTracks';
import { PlaylistVisibilityToggle } from './PlaylistVisibilityToggle';
import { RecommendedSongs } from './RecommendedSongs';
import { PlaylistSongFinder } from './PlaylistSongFinder';
import { PlaylistToolbar } from './PlaylistToolbar';
import { PlaylistExtras } from '../../extensions/slots/PlaylistExtras';
import { usePlaylist, usePlaylistItems } from './playlistsApi';
import './playlists.css';

/** One playlist: its tracks (playable/removable/filterable), plus delete. A
 * playlist you own also carries its own song finder, so an EMPTY one you just
 * made is a place to build from ("Let's find something…"), not a dead end
 * telling you to go to Search. */
export function PlaylistDetail() {
  const { id } = useParams<{ id: string }>();
  const { tracks, isLoading, isError, refetch } = usePlaylistItems(id);
  const { playlist } = usePlaylist(id);
  const owned = playlist?.CanDelete === true;
  // Only someone ELSE's empty playlist is a true empty state; an owned one shows
  // the header + finder. While the header is still loading (playlist null) we
  // don't yet know, so hold the empty state back rather than flash it.
  const isEmpty = tracks.length === 0 && playlist !== null && !owned;

  return (
    <BarPage
      kind="detail"
      title={playlist?.Name ?? 'Playlist'}
      start={<IonBackButton defaultHref="/library" />}
      end={<PlaylistToolbar playlistId={id} playlist={playlist} />}
    >
      <LoadState
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
        isEmpty={isEmpty}
        emptyTitle="This playlist is empty"
        emptyMessage="Its owner hasn't added any songs yet."
        skeleton={<TrackListSkeleton />}
      >
        <div data-testid="playlist-detail">
          <PlaylistHeader playlist={playlist} tracks={tracks} />
          <PlaylistVisibilityToggle playlistId={id} owned={owned} />
          <PlaylistTracks
            playlistId={id}
            playlistName={playlist?.Name}
            tracks={tracks}
            editable={owned}
          />
          {/* Find + add songs right here — the playlist you own is where you build it. */}
          {owned && (
            <PlaylistSongFinder
              playlistId={id}
              playlistName={playlist?.Name ?? 'playlist'}
              tracks={tracks}
            />
          )}
          {/* Persistent "request these" list for a Deezer-imported playlist —
                renders nothing unless this playlist mirrors a Deezer subscription. */}
          <PlaylistExtras playlistId={id} />
          {/* Add-recommendations only makes sense for a playlist you own. */}
          {owned && <RecommendedSongs playlistId={id} tracks={tracks} />}
        </div>
      </LoadState>
    </BarPage>
  );
}
