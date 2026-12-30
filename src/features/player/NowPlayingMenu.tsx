import { IonActionSheet, IonIcon } from '@ionic/react';
import { ellipsisHorizontal } from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import { usePlaylists, useAddToPlaylist } from '../playlists/playlistsApi';
import { addToPlaylistWithToast } from '../playlists/addWithToast';
import { NewPlaylistAlert } from '../playlists/NewPlaylistAlert';
import { LazyPlaylistPicker } from '../playlists/LazyPlaylistPicker';
import { useNewPlaylistFromTrack } from '../playlists/useNewPlaylistFromTrack';
import { touchPlaylistAdd } from '../playlists/recentPlaylistAdds';
import { usePlayItem } from './usePlayItem';
import { nowPlayingMenuButtons } from './nowPlayingMenuButtons';
import { useToast } from '../toast/useToast';
import { copyShareLink, shareOrigin } from '../share/shareLink';
import { useOverlay } from '../../lib/useOverlay';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

/** The now-playing "…" menu: jump to the current track's song/album/artist,
 * copy its link, or add it to a new or existing playlist, then close the full
 * player so the destination shows. */
export function NowPlayingMenu({
  track,
  onNavigate,
}: {
  track: JellyfinItem;
  onNavigate: () => void;
}) {
  const overlay = useOverlay<'menu' | 'pick' | 'new'>();
  const history = useHistory();
  const { playlists } = usePlaylists();
  const add = useAddToPlaylist();
  const playItem = usePlayItem();
  const toast = useToast();
  const go = (path: string) => {
    history.push(path);
    onNavigate();
  };
  const buttons = nowPlayingMenuButtons(track, {
    goToSong: () => go(`/song/${track.Id}`),
    startRadio: () => {
      void playItem(track);
      toast('Starting radio');
    },
    goToAlbum: () => go(`/album/${track.AlbumId}`),
    goToArtist: () => go(`/artist/${track.ArtistItems?.[0]?.Id}`),
    copyLink: () =>
      void copyShareLink(track, shareOrigin()).then((ok) =>
        toast(ok ? 'Link copied' : 'Could not copy link'),
      ),
    addToPlaylist: () => overlay.show('pick'),
  });
  const createNamed = useNewPlaylistFromTrack(track.Id, onNavigate);
  return (
    <>
      <button
        type="button"
        className="fullplayer__foot-btn"
        onClick={() => overlay.show('menu')}
        data-testid="full-player-more"
        aria-label="More options"
      >
        <IonIcon icon={ellipsisHorizontal} /> More
      </button>
      <IonActionSheet
        isOpen={overlay.open === 'menu'}
        header="Track options"
        buttons={buttons}
        onDidDismiss={() => overlay.closed('menu')}
      />
      <LazyPlaylistPicker
        open={overlay.open === 'pick'}
        playlists={playlists}
        onClose={() => overlay.closed('pick')}
        onPick={(pl) => {
          touchPlaylistAdd(pl.Id, Date.now());
          addToPlaylistWithToast(add, toast, pl.Id, track.Id, pl.Name ?? 'playlist', () =>
            go(`/playlist/${pl.Id}`),
          );
        }}
        onNew={(name) => (name ? createNamed(name) : overlay.show('new'))}
      />
      <NewPlaylistAlert
        open={overlay.open === 'new'}
        onClose={() => overlay.closed('new')}
        itemId={track.Id}
        onNavigate={onNavigate}
      />
    </>
  );
}
