import { PlaylistCover } from './PlaylistCover';
import { PlaylistFavoriteButton } from './PlaylistFavoriteButton';
import { CollectionActions } from '../player/CollectionActions';
import { DownloadCollectionButton } from '../downloads/DownloadCollectionButton';
import { ShareButton } from '../share/ShareButton';
import { GradientHeader } from '../color/GradientHeader';
import { collectionSummary } from '../player/playerFormat';
import type { JellyfinItem } from '../../lib/jellyfinTypes';
import { pageTitleProps } from '../../components/barPage/usePageBar';

/** The playlist detail header: cover, title, description, song-count summary,
 * and the actions row: favorite/download/share, then the Play + Shuffle pair. */
export function PlaylistHeader({
  playlist,
  tracks,
}: {
  playlist: JellyfinItem | null;
  tracks: JellyfinItem[];
}) {
  return (
    <>
      <GradientHeader item={playlist}>
        <div className="playlist__header">
          <PlaylistCover playlist={playlist} tracks={tracks} size={160} />
          <h1
            {...pageTitleProps}
            className="playlist__title cad-headline"
            data-testid="playlist-title"
          >
            {playlist?.Name ?? 'Playlist'}
          </h1>
          {playlist?.Overview && (
            <p className="playlist__desc cad-meta" data-testid="playlist-desc">
              {playlist.Overview}
            </p>
          )}
          <p className="cad-meta" data-testid="playlist-summary">
            {collectionSummary(tracks)}
          </p>
        </div>
      </GradientHeader>
      {/* Utility icons on the left, the Play + Shuffle pair on the right — the
          same shape as the album header, so the two ways to start stand out. */}
      <div className="playlist__actions">
        <div className="playlist__secondary">
          <PlaylistFavoriteButton playlist={playlist} />
          <DownloadCollectionButton
            tracks={tracks}
            playlist={playlist ? { id: playlist.Id, name: playlist.Name ?? 'Playlist' } : undefined}
          />
          <ShareButton item={playlist} />
        </div>
        <CollectionActions
          tracks={tracks}
          collectionId={playlist?.Id}
          context={
            playlist
              ? {
                  kind: 'playlist',
                  label: playlist.Name ?? 'Playlist',
                  path: `/playlist/${playlist.Id}`,
                }
              : undefined
          }
        />
      </div>
    </>
  );
}
