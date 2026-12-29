import { useHistory } from 'react-router-dom';
import { useInView } from '../../lib/useInView';
import { isExtensionEnabled } from '../flags';
import { DiscoverCard } from './DiscoverCard';
import { playlistCopy } from './discoverCopy';
import { useEffectivePlaylist } from './discoverOverrides';
import { discoverPlaylistPath, followedPlaylistPath } from './discoverPaths';
import { usePlaylistCoverage } from './discoverQueries';
import type { DiscoverPlaylist } from './discoverTypes';
import type { useFollowPlaylist } from './useFollowPlaylist';

export type FollowActions = ReturnType<typeof useFollowPlaylist>;

/** A Deezer playlist to follow. Its coverage ("X of N songs on Cadence now") is
 * heavy for the server, so it is fetched only once the card scrolls into view
 * and never for a playlist already in Your Library. Tapping the title opens the
 * full playlist page; the button follows it (or opens it, once followed). */
export function PlaylistCard({
  playlist: raw,
  follow,
}: {
  playlist: DiscoverPlaylist;
  follow: FollowActions;
}) {
  const history = useHistory();
  const playlist = useEffectivePlaylist(raw);
  const { ref, inView } = useInView();
  const coverage = usePlaylistCoverage(playlist.DeezerId, inView && !playlist.Following);
  const copy = playlistCopy(playlist, coverage.data);
  const action =
    copy.action?.kind === 'follow' && !isExtensionEnabled('deezerImport') ? null : copy.action;
  const open = () => history.push(discoverPlaylistPath(playlist.DeezerId), { playlist });
  const onAction = () => {
    if (action?.kind === 'open') history.push(followedPlaylistPath(playlist));
    else if (action?.kind === 'follow') void follow.follow(playlist.DeezerId);
  };
  return (
    <DiscoverCard
      kind="playlist"
      title={playlist.Title}
      subtitle={playlist.Creator ? `by ${playlist.Creator}` : undefined}
      art={playlist.Picture}
      copy={{ ...copy, action }}
      busy={follow.isFollowing(playlist.DeezerId)}
      onOpen={open}
      onAction={onAction}
      cardRef={ref}
    />
  );
}
