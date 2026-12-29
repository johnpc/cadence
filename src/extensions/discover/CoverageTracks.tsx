import { trackMark } from './discoverCopy';
import type { CoverageTrack } from './discoverTypes';
import './discover.css';

/** The playlist page's track list: every song in playlist order with its mark —
 * "On Cadence" (plays once followed) or "Syncs in later" (arrives as its artist
 * is added). Plain rows; nothing here plays, the followed playlist does. */
export function CoverageTracks({ tracks }: { tracks: CoverageTrack[] }) {
  return (
    <ol className="dtracks" data-testid="discover-tracks" aria-label="Songs">
      {tracks.map((t, i) => {
        const on = t.Availability === 'OnCadence';
        return (
          <li
            className="dtrack"
            data-testid="discover-track"
            data-availability={t.Availability}
            key={`${i}-${t.Title}`}
          >
            <span className="dtrack__num cad-meta">{i + 1}</span>
            <span className="dtrack__meta">
              <span className="dtrack__title">{t.Title}</span>
              <span className="dtrack__artist cad-meta">
                {t.Album ? `${t.Artist} · ${t.Album}` : t.Artist}
              </span>
            </span>
            <span
              className={on ? 'dtrack__mark dtrack__mark--on' : 'dtrack__mark dtrack__mark--later'}
              data-testid="discover-track-mark"
            >
              {trackMark(t.Availability)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
