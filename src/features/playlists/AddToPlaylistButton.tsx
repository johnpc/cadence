import { IonActionSheet, IonIcon } from '@ionic/react';
import { ellipsisHorizontal } from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import { usePlaylists } from './playlistsApi';
import { addToPlaylistWithToast } from './addWithToast';
import { touchPlaylistAdd } from './recentPlaylistAdds';
import { useTrackMenuActions, type RowEdit } from './useTrackMenuActions';
import { useNewPlaylistFromTrack } from './useNewPlaylistFromTrack';
import { LazyPlaylistPicker } from './LazyPlaylistPicker';
import { NewPlaylistAlert } from './NewPlaylistAlert';
import { useToast } from '../toast/useToast';
import { useOverlay } from '../../lib/useOverlay';
import type { JellyfinItem } from '../../lib/jellyfinTypes';
import './addToPlaylist.css';

/** The per-track "…" menu — the single trailing control on every track row. It
 * holds ALL row actions (like, download, play next, add to queue, add to
 * playlist, radio, go to album/artist, copy link, and — in an editable playlist
 * — reorder + remove), so the row itself stays art + title + "…". "Add to
 * playlist…" opens the filterable picker sheet (LazyPlaylistPicker). */
export function AddToPlaylistButton({ track, edit }: { track: JellyfinItem; edit?: RowEdit }) {
  const overlay = useOverlay<'menu' | 'pick' | 'new'>();
  const { playlists } = usePlaylists();
  const toast = useToast();
  const history = useHistory();
  const { buttons, add } = useTrackMenuActions(track, () => overlay.show('pick'), edit);
  const createNamed = useNewPlaylistFromTrack(track.Id);

  return (
    <>
      <button
        type="button"
        className="add-pl-btn"
        onClick={(e) => {
          e.stopPropagation();
          overlay.show('menu');
        }}
        data-testid="add-to-playlist"
        aria-label="Track options"
      >
        <IonIcon icon={ellipsisHorizontal} />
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
          touchPlaylistAdd(pl.Id, Date.now()); // bubble this playlist up next time
          addToPlaylistWithToast(add, toast, pl.Id, track.Id, pl.Name ?? 'playlist', () =>
            history.push(`/playlist/${pl.Id}`),
          );
        }}
        onNew={(name) => (name ? createNamed(name) : overlay.show('new'))}
      />
      <NewPlaylistAlert
        open={overlay.open === 'new'}
        onClose={() => overlay.closed('new')}
        itemId={track.Id}
      />
    </>
  );
}
