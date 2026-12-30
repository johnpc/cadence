import { useState } from 'react';
import { IonIcon, IonModal, IonSearchbar } from '@ionic/react';
import { addCircleOutline, closeOutline, heart } from 'ionicons/icons';
import { TrackArt } from '../player/TrackArt';
import { getRecentPlaylistAdds } from './recentPlaylistAdds';
import { createSuggestion, pickerPlaylists, songCountLabel } from './pickerRows';
import { isPhoneViewport, sheetModalProps } from '../../lib/sheetLayout';
import type { JellyfinItem } from '../../lib/jellyfinTypes';
import './playlistPicker.css';

/** The "Add to playlist" picker: a bottom sheet (dialog on desktop) with a
 * filter box, a New-playlist row and every playlist you own as a cover + name
 * + song-count row — favourites and recently-used first. Typing a name that
 * matches nothing turns the first row into "Create “name”", so a brand-new
 * playlist is one tap with no second prompt. Replaces the old action sheet,
 * which on a long playlist list meant scrolling a wall of text buttons. */
export function PlaylistPicker({
  open,
  playlists,
  onPick,
  onNew,
  onClose,
}: {
  open: boolean;
  playlists: JellyfinItem[];
  /** Add to this existing playlist (the picker closes itself). */
  onPick: (playlist: JellyfinItem) => void;
  /** Create a new playlist — with `name` when the user typed one that matched
   * nothing, else undefined to open the name prompt. */
  onNew: (name?: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const rows = pickerPlaylists(playlists, getRecentPlaylistAdds(), query);
  const suggestion = createSuggestion(query, rows);
  const close = () => {
    setQuery('');
    onClose();
  };
  const pick = (pl: JellyfinItem) => {
    close();
    onPick(pl);
  };
  const create = () => {
    close();
    onNew(suggestion ?? undefined);
  };
  return (
    <IonModal
      isOpen={open}
      onDidDismiss={close}
      className="pl-picker-modal"
      {...sheetModalProps(isPhoneViewport())}
    >
      <div className="pl-picker" data-testid="playlist-picker">
        <div className="pl-picker__head">
          <h2 className="cad-headline">Add to playlist</h2>
          <button type="button" className="pl-picker__close" onClick={close} aria-label="Close">
            <IonIcon icon={closeOutline} />
          </button>
        </div>
        <IonSearchbar
          className="pl-picker__search"
          value={query}
          debounce={0}
          placeholder="Find a playlist"
          aria-label="Find a playlist"
          onIonInput={(e) => setQuery(e.detail.value ?? '')}
          data-testid="playlist-picker-search"
        />
        <div className="pl-picker__list">
          <button
            type="button"
            className="pl-picker__row pl-picker__row--new"
            onClick={create}
            data-testid="playlist-picker-new"
          >
            <span className="pl-picker__new-icon" aria-hidden="true">
              <IonIcon icon={addCircleOutline} />
            </span>
            <span className="pl-picker__name">
              {suggestion ? `Create “${suggestion}”` : 'New playlist'}
            </span>
          </button>
          {rows.map((pl) => (
            <button
              type="button"
              key={pl.Id}
              className="pl-picker__row"
              onClick={() => pick(pl)}
              aria-label={pl.Name ?? 'Playlist'}
              data-testid="playlist-picker-row"
            >
              <TrackArt item={pl} size={44} />
              <span className="pl-picker__meta">
                <span className="pl-picker__name">{pl.Name}</span>
                <span className="pl-picker__count cad-meta">{songCountLabel(pl.ChildCount)}</span>
              </span>
              {pl.UserData?.IsFavorite && (
                <IonIcon className="pl-picker__heart" icon={heart} aria-hidden="true" />
              )}
            </button>
          ))}
          {rows.length === 0 && (
            <p className="pl-picker__empty cad-meta" data-testid="playlist-picker-empty">
              No playlist named “{query.trim()}” yet.
            </p>
          )}
        </div>
      </div>
    </IonModal>
  );
}
