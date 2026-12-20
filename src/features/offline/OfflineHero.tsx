import { IonIcon } from '@ionic/react';
import { cloudOfflineOutline, shuffle } from 'ionicons/icons';
import { usePlayer } from '../player/usePlayer';
import { setPlayContext } from '../player/playContext';
import { useForceOffline } from '../settings/useForceOffline';
import { useOfflineReason } from '../shell/useOfflineShell';
import { probeServer } from '../../lib/reachabilityProbe';
import { offlineSummary } from './offlineSummary';
import type { OfflineLibrary } from './offlineLibraryData';
import './offlineHome.css';

/** The offline home's header card: says WHY the app is offline (Offline mode on,
 * or the server unreachable), sums up what is on the device, and offers the two
 * things that matter here — shuffle everything downloaded, or get back online:
 * "Go online" flips the Settings toggle off right here; "Retry connection"
 * probes the server now (the shell also retries on its own). */
export function OfflineHero({ lib }: { lib: OfflineLibrary }) {
  const { playShuffled } = usePlayer();
  const { setForceOffline } = useForceOffline();
  const forced = useOfflineReason() === 'forced';
  const summary = offlineSummary(lib);
  const shuffleAll = () => {
    setPlayContext({ kind: 'your library', label: 'Downloads', tracks: lib.songs });
    playShuffled(lib.songs);
  };
  return (
    <section className="offline-hero" data-testid="offline-hero">
      <p className="offline-hero__kicker cad-kicker">
        <IonIcon icon={cloudOfflineOutline} aria-hidden="true" />
        {forced ? 'Offline mode' : 'You’re offline'}
      </p>
      <p className="offline-hero__summary cad-body" data-testid="offline-summary">
        {summary
          ? `${summary} on this device.`
          : 'Nothing on this device yet. Go online and tap the download icon on anything to keep it here.'}
      </p>
      <div className="offline-hero__actions">
        {lib.songs.length > 0 && (
          <button
            type="button"
            className="offline-hero__primary"
            data-testid="offline-shuffle-all"
            onClick={shuffleAll}
          >
            <IonIcon icon={shuffle} aria-hidden="true" />
            Shuffle all
          </button>
        )}
        {forced ? (
          <button
            type="button"
            className="offline-hero__secondary"
            data-testid="offline-go-online"
            onClick={() => setForceOffline(false)}
          >
            Go online
          </button>
        ) : (
          <button
            type="button"
            className="offline-hero__secondary"
            data-testid="offline-retry-connection"
            onClick={() => void probeServer()}
          >
            Retry connection
          </button>
        )}
      </div>
    </section>
  );
}
