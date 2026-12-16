import { Link } from 'react-router-dom';
import { albumLine } from './playerFormat';
import { isAudiobook } from '../audiobook/isAudiobook';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

/** The "Album · 2021" line under the artist in the full player. The album name
 * links to its album page when the track carries an album id; the year rides
 * after it as plain text. Audiobooks skip it (their "album" IS the book title
 * already shown above), as does a track that knows neither album nor year. */
export function FullPlayerAlbum({
  track,
  onNavigate,
}: {
  track: JellyfinItem | null;
  onNavigate: () => void;
}) {
  if (!track || isAudiobook(track)) return null;
  const line = albumLine(track);
  if (!line) return null;
  const year = track.ProductionYear ? String(track.ProductionYear) : '';
  const linked = Boolean(track.Album && track.AlbumId);
  return (
    <p className="fullplayer__album cad-meta" data-testid="full-player-album">
      {linked ? (
        <>
          <Link
            className="fullplayer__artist-link"
            to={`/album/${track.AlbumId}`}
            onClick={onNavigate}
          >
            {track.Album}
          </Link>
          {year && ` · ${year}`}
        </>
      ) : (
        line
      )}
    </p>
  );
}
