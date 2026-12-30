import { IonBackButton } from '@ionic/react';
import { useHistory, useParams } from 'react-router-dom';
import { BarPage } from '../../components/barPage/BarPage';
import { pageTitleProps } from '../../components/barPage/usePageBar';
import { LoadState } from '../../components/LoadState';
import { TrackListSkeleton } from '../../components/Skeleton';
import { isExtensionEnabled } from '../flags';
import { CoverageTracks } from './CoverageTracks';
import { CardArt } from './DiscoverCard';
import { MissingArtists } from './MissingArtists';
import { playlistBodyState, playlistCopy } from './discoverCopy';
import { useEffectivePlaylist } from './discoverOverrides';
import { fallbackPlaylist, followedPlaylistPath } from './discoverPaths';
import { usePlaylistCoverage } from './discoverQueries';
import { useAddToCadence } from './useAddToCadence';
import { useFollowPlaylist } from './useFollowPlaylist';
import { usePlaylistSummary } from './usePlaylistSummary';
import './discover.css';

/** A Deezer playlist in full: hero (cover, title, creator, "Deezer playlist · N
 * songs"), the status sentence, the Follow button, then every song with its
 * "On Cadence" / "Syncs in later" mark and the missing artists, each addable.
 * A playlist Deezer no longer has shows "Playlist not found" instead. */
export function DiscoverPlaylistPage() {
  const { deezerId } = useParams<{ deezerId: string }>();
  const history = useHistory();
  const summary = usePlaylistSummary(deezerId);
  const coverage = usePlaylistCoverage(deezerId, !summary.notFound);
  const playlist = useEffectivePlaylist(
    summary.playlist ?? fallbackPlaylist(deezerId, coverage.data?.Total),
  );
  const follow = useFollowPlaylist();
  const add = useAddToCadence();
  const copy = playlistCopy(playlist, coverage.data);
  const action =
    copy.action?.kind === 'follow' && !isExtensionEnabled('deezerImport') ? null : copy.action;
  const onAction = () => {
    if (action?.kind === 'open') history.push(followedPlaylistPath(playlist));
    else if (action?.kind === 'follow') void follow.follow(playlist.DeezerId);
  };
  const busy = follow.isFollowing(playlist.DeezerId);
  const tracks = coverage.data?.Tracks ?? [];
  const body = playlistBodyState(summary.notFound, { ...coverage, tracks: tracks.length });
  return (
    <BarPage kind="detail" title={playlist.Title} start={<IonBackButton defaultHref="/discover" />}>
      <div data-testid="discover-playlist">
        {!summary.notFound && (
          <header className="dplaylist__hero">
            <CardArt className="dplaylist__cover" src={playlist.Picture} title={playlist.Title} />
            <div className="dplaylist__text">
              <span className="cad-kicker" data-testid="discover-playlist-kicker">
                {copy.kicker}
              </span>
              <h1
                {...pageTitleProps}
                className="dplaylist__title cad-hero"
                data-testid="discover-playlist-title"
              >
                {playlist.Title}
              </h1>
              {playlist.Creator && <p className="cad-meta">by {playlist.Creator}</p>}
              <p className="dplaylist__status cad-meta" data-testid="discover-playlist-status">
                {copy.status}
              </p>
              {action && (
                <button
                  type="button"
                  className={`discover-button dplaylist__follow${
                    action.kind === 'follow' ? ' discover-button--primary' : ''
                  }`}
                  data-testid="discover-playlist-action"
                  data-action={action.kind}
                  disabled={busy}
                  onClick={onAction}
                >
                  {busy ? 'Working…' : action.label}
                </button>
              )}
            </div>
          </header>
        )}
        <div className="dplaylist__body">
          <LoadState
            isLoading={body.isLoading}
            isError={body.isError}
            onRetry={() => void coverage.refetch()}
            isEmpty={body.isEmpty}
            emptyTitle={body.emptyTitle}
            emptyMessage={body.emptyMessage}
            skeleton={<TrackListSkeleton />}
          >
            <CoverageTracks tracks={tracks} />
            <MissingArtists names={coverage.data?.MissingArtists ?? []} add={add} />
          </LoadState>
        </div>
      </div>
    </BarPage>
  );
}
