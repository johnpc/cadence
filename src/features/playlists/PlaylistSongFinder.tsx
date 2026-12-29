import { useState } from 'react';
import { IonIcon, IonSearchbar, IonSpinner } from '@ionic/react';
import { add } from 'ionicons/icons';
import { AddableTrackRow } from './AddableTrackRow';
import { usePlaylistSongFinder } from './usePlaylistSongFinder';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

/** The playlist page's own song finder (owner only): search the catalogue and
 * add hits to THIS playlist without leaving it. Open by default on an empty
 * playlist ("Let's find something for your playlist"); on one with songs it
 * folds to an "Add songs" button, and stays open once used this visit so
 * adding the first song doesn't hide the box you're typing in. */
export function PlaylistSongFinder({
  playlistId,
  playlistName,
  tracks,
}: {
  playlistId: string;
  playlistName: string;
  tracks: JellyfinItem[];
}) {
  const [open, setOpen] = useState(() => tracks.length === 0);
  const finder = usePlaylistSongFinder(playlistId, playlistName, tracks);

  if (!open) {
    return (
      <button
        type="button"
        className="playlist__finder-open"
        data-testid="playlist-finder-open"
        onClick={() => setOpen(true)}
      >
        <IonIcon icon={add} aria-hidden="true" /> Add songs
      </button>
    );
  }

  return (
    <section className="playlist-finder" data-testid="playlist-finder">
      <h2 className="cad-headline playlist-finder__title">
        {tracks.length === 0 ? "Let's find something for your playlist" : 'Add songs'}
      </h2>
      <IonSearchbar
        className="playlist__search playlist-finder__search"
        value={finder.query}
        debounce={0}
        placeholder="Search for songs"
        aria-label="Search for songs to add"
        onIonInput={(e) => finder.setQuery(e.detail.value ?? '')}
        data-testid="playlist-finder-search"
      />
      {finder.isSearching && (
        <div className="playlist-finder__state" data-testid="playlist-finder-loading">
          <IonSpinner name="crescent" />
        </div>
      )}
      {finder.isError && (
        <p className="cad-meta playlist-finder__state" data-testid="playlist-finder-error">
          Couldn’t search right now.
        </p>
      )}
      {finder.isEmpty && (
        <p className="cad-meta playlist-finder__state" data-testid="playlist-finder-empty">
          No songs match “{finder.query.trim()}”.
        </p>
      )}
      {finder.results.map((track) => (
        <AddableTrackRow
          key={track.Id}
          track={track}
          state={finder.stateFor(track)}
          onAdd={finder.addSong}
          testId="playlist-finder-result"
        />
      ))}
    </section>
  );
}
