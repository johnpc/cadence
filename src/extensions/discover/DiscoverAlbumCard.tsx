import { useHistory } from 'react-router-dom';
import { usePlayItem } from '../../features/player/usePlayItem';
import { isExtensionEnabled } from '../flags';
import type { AddActions } from './ArtistCard';
import { DiscoverCard } from './DiscoverCard';
import { albumCopy } from './discoverCopy';
import { useAlbumAvailability } from './discoverOverrides';
import type { DiscoverAlbum } from './discoverTypes';

/** An album on Discover (a new release, or trending): on Cadence → Play it;
 * not yet → Add to Cadence (adds the whole artist); artist already tracked →
 * Look for it now. Lidarr actions are offered only where the proxy is on. */
export function DiscoverAlbumCard({
  album,
  context,
  add,
}: {
  album: DiscoverAlbum;
  context: 'new' | 'trending';
  add: AddActions;
}) {
  const history = useHistory();
  const playItem = usePlayItem();
  const availability = useAlbumAvailability(album);
  const copy = albumCopy(context, { ...album, Availability: availability });
  const lidarrAction = copy.action?.kind === 'add' || copy.action?.kind === 'look';
  const action = lidarrAction && !isExtensionEnabled('requests') ? null : copy.action;
  const open = album.JellyfinAlbumId
    ? () => history.push(`/album/${album.JellyfinAlbumId}`)
    : undefined;
  const onAction = () => {
    if (action?.kind === 'play' && album.JellyfinAlbumId) {
      void playItem({ Id: album.JellyfinAlbumId, Name: album.Title, Type: 'MusicAlbum' });
    } else if (action?.kind === 'add') void add.addAlbum(album);
    else if (action?.kind === 'look') void add.lookForAlbum(album);
  };
  return (
    <DiscoverCard
      kind="album"
      title={album.Title}
      subtitle={album.Artist}
      art={album.Cover}
      copy={{ ...copy, action }}
      availability={availability}
      busy={add.busy(album.Artist)}
      onOpen={open}
      onAction={onAction}
    />
  );
}
