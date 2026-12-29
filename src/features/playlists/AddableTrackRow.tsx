import { IonIcon } from '@ionic/react';
import { addCircleOutline, checkmarkCircle, closeOutline } from 'ionicons/icons';
import { Link } from 'react-router-dom';
import { TrackArt } from '../player/TrackArt';
import { artistLine } from '../player/playerFormat';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

/** Whether a candidate song can still be added to the playlist. */
export type AddState = 'addable' | 'added' | 'in-playlist';

/** A song offered for ADDING to a playlist (a recommendation, a search hit):
 * art + title + artist linking to the song, then an Add button that becomes a
 * check once the song is in the playlist, plus an optional Dismiss. Shared by
 * "Recommended songs to add" and the playlist's song finder so both read as one
 * surface. `testId` names the row for tests (buttons are `<testId>-add` /
 * `<testId>-dismiss`). */
export function AddableTrackRow({
  track,
  state = 'addable',
  onAdd,
  onDismiss,
  testId = 'addable-track',
}: {
  track: JellyfinItem;
  state?: AddState;
  onAdd: (track: JellyfinItem) => void;
  onDismiss?: (track: JellyfinItem) => void;
  testId?: string;
}) {
  const inPlaylist = state !== 'addable';
  return (
    <div className="playlist-rec" data-testid={testId} data-track-id={track.Id} data-state={state}>
      <Link className="playlist-rec__info" to={`/song/${track.Id}`}>
        <TrackArt item={track} size={44} />
        <span className="playlist-rec__meta">
          <span className="playlist-rec__name">{track.Name}</span>
          <span className="playlist-rec__artist cad-meta">{artistLine(track)}</span>
        </span>
      </Link>
      <button
        type="button"
        className={inPlaylist ? 'playlist-rec__add playlist-rec__add--done' : 'playlist-rec__add'}
        data-testid={`${testId}-add`}
        aria-label={inPlaylist ? `${track.Name} is in this playlist` : `Add ${track.Name}`}
        disabled={inPlaylist}
        onClick={() => onAdd(track)}
      >
        <IonIcon icon={inPlaylist ? checkmarkCircle : addCircleOutline} />
      </button>
      {onDismiss && (
        <button
          type="button"
          className="playlist-rec__dismiss"
          data-testid={`${testId}-dismiss`}
          aria-label={`Dismiss ${track.Name}`}
          onClick={() => onDismiss(track)}
        >
          <IonIcon icon={closeOutline} />
        </button>
      )}
    </div>
  );
}
