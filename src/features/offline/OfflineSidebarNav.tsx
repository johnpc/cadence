import { Link } from 'react-router-dom';
import { useOfflineLibrary } from './useOfflineLibrary';
import { offlineSegments } from './useOfflineSegment';
import './offlineLibrary.css';

const LABELS = {
  playlists: 'Playlists',
  artists: 'Artists',
  albums: 'Albums',
  audiobooks: 'Audiobooks',
  songs: 'Songs',
} as const;

/** The desktop sidebar's library area while Offline mode is on: one row per
 * downloaded category with its count, each opening the Downloads tab on that
 * section. Replaces the server-backed library list. */
export function OfflineSidebarNav() {
  const lib = useOfflineLibrary();
  const sections = offlineSegments(lib).filter((s) => s.count > 0);
  return (
    <nav className="offline-sidebar" aria-label="Downloads" data-testid="offline-sidebar">
      <p className="offline-sidebar__title cad-kicker">On this device</p>
      {sections.length === 0 && <p className="cad-meta">Nothing downloaded yet.</p>}
      {sections.map((s) => (
        <Link
          key={s.key}
          className="offline-sidebar__row"
          to={`/library?section=${s.key}`}
          data-testid="offline-sidebar-section"
        >
          <span>{LABELS[s.key]}</span>
          <span className="cad-meta">{s.count}</span>
        </Link>
      ))}
    </nav>
  );
}
