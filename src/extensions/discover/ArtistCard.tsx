import { useHistory } from 'react-router-dom';
import { isExtensionEnabled } from '../flags';
import { DiscoverCard } from './DiscoverCard';
import { artistCopy } from './discoverCopy';
import { useArtistAvailability } from './discoverOverrides';
import type { DiscoverArtist } from './discoverTypes';
import type { useAddToCadence } from './useAddToCadence';

export type AddActions = ReturnType<typeof useAddToCadence>;

/** An artist on Discover (trending, or a search result): on Cadence → Open its
 * page; not yet → Add to Cadence (whole discography); on its way → a badge.
 * Add is offered only where the Lidarr proxy is on. */
export function ArtistCard({
  artist,
  context,
  add,
}: {
  artist: DiscoverArtist;
  context: 'trending' | 'search';
  add: AddActions;
}) {
  const history = useHistory();
  const availability = useArtistAvailability(artist);
  const copy = artistCopy(context, availability);
  const action =
    copy.action?.kind === 'add' && !isExtensionEnabled('requests') ? null : copy.action;
  const open = artist.JellyfinArtistId
    ? () => history.push(`/artist/${artist.JellyfinArtistId}`)
    : undefined;
  const onAction = () => {
    if (action?.kind === 'open') open?.();
    else if (action?.kind === 'add') void add.addArtist(artist.Name);
  };
  return (
    <DiscoverCard
      kind="artist"
      title={artist.Name}
      art={artist.Picture}
      copy={{ ...copy, action }}
      availability={availability}
      busy={add.busy(artist.Name)}
      onOpen={open}
      onAction={onAction}
    />
  );
}
