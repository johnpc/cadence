import { useHistory } from 'react-router-dom';
import { CardShelf } from './CardShelf';
import { DailyMixShelf } from './DailyMixShelf';
import { SongShelves } from './SongShelves';
import { ContinueReadingShelf } from '../bookshelf/ContinueReadingShelf';
import { useHomeShelves } from './useHomeShelves';
export { useHomeShelves } from './useHomeShelves';
import { usePlayItem, useShuffleItem } from '../player/usePlayItem';
import { usePrefetchItem } from './usePrefetchItem';
import { useIdlePrefetch } from './useIdlePrefetch';
import { detailPath } from './itemPath';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

export function HomeShelves({ shelves }: { shelves: ReturnType<typeof useHomeShelves> }) {
  const { albums, saved, recent, artists, jumpBackIn, community, favorites } = shelves;
  const playItem = usePlayItem();
  const shuffleItem = useShuffleItem();
  // One handler each, shared by every collection shelf: a card's play FAB
  // starts the item in order, its shuffle twin starts it from a random song.
  const play = (item: JellyfinItem) => void playItem(item);
  const shuffle = (item: JellyfinItem) => void shuffleItem(item);
  const prefetch = usePrefetchItem();
  const history = useHistory();
  // Idle-warm the most-likely first tap (see useIdlePrefetch).
  useIdlePrefetch(jumpBackIn.items[0] ?? albums.albums[0], prefetch);
  const openAlbum = (item: { Id: string }) => history.push(`/album/${item.Id}`);
  const openArtist = (item: { Id: string }) => history.push(`/artist/${item.Id}`);
  const openPlaylist = (item: { Id: string }) => history.push(`/playlist/${item.Id}`);
  return (
    <div data-testid="home-shelves">
      {jumpBackIn.items.length > 0 && (
        <CardShelf
          title="Jump back in"
          items={jumpBackIn.items}
          state={jumpBackIn}
          onOpen={(item) => history.push(detailPath(item))}
          onPlay={play}
          onShuffle={shuffle}
          onPrefetch={prefetch}
        />
      )}
      {/* The books you are in the middle of — Home's one books shelf. */}
      <ContinueReadingShelf />
      <CardShelf
        title="Recently added"
        items={albums.albums}
        state={albums}
        onOpen={openAlbum}
        onPlay={play}
        onShuffle={shuffle}
        onPrefetch={prefetch}
        hideWhenEmpty
        testId="album-shelf"
      />
      {favorites.playlists.length > 0 && (
        <CardShelf
          title="Your favorite playlists"
          items={favorites.playlists}
          state={favorites}
          seeAllHref="/library?filter=playlists"
          onOpen={openPlaylist}
          onPlay={play}
          onShuffle={shuffle}
          onPrefetch={prefetch}
          testId="favorite-playlists-shelf"
        />
      )}
      <DailyMixShelf artists={artists.artists} recentTracks={recent.songs} />
      <SongShelves shelves={shelves} />
      {artists.artists.length > 0 && (
        <CardShelf
          title="Your artists"
          items={artists.artists}
          state={artists}
          seeAllHref="/library?filter=artists"
          onOpen={openArtist}
          onPlay={play}
          onPrefetch={prefetch}
          round
        />
      )}
      {saved.albums.length > 0 && (
        <CardShelf
          title="From your library"
          items={saved.albums}
          state={saved}
          seeAllHref="/library?filter=albums"
          onOpen={openAlbum}
          onPlay={play}
          onShuffle={shuffle}
          onPrefetch={prefetch}
          testId="album-shelf"
        />
      )}
      {community.playlists.length > 0 && (
        <CardShelf
          title="From the community"
          items={community.playlists}
          state={community}
          onOpen={openPlaylist}
          onPlay={play}
          onShuffle={shuffle}
          onPrefetch={prefetch}
        />
      )}
    </div>
  );
}
