import { IonIcon } from '@ionic/react';
import { cloudOfflineOutline, shuffle } from 'ionicons/icons';
import { usePlayer } from '../player/usePlayer';
import { setPlayContext } from '../player/playContext';
import { useForceOffline } from '../settings/useForceOffline';
import { offlineSummary } from './offlineSummary';
import type { OfflineLibrary } from './offlineLibraryData';
import './offlineHome.css';

/** The offline home's header card: says the app is in Offline mode, sums up what
 * is on the device, and offers the two things that matter here — shuffle
 * everything downloaded, or go back online. "Go online" flips the Settings
 * toggle off right here so leaving offline mode is one tap, not a trip to
 * Settings. */
export function OfflineHero({ lib }: { lib: OfflineLibrary }) {
  const { playShuffled } = usePlayer();
  const { setForceOffline } = useForceOffline();
  const summary = offlineSummary(lib);
  const shuffleAll = () => {
    setPlayContext({ kind: 'your library', label: 'Downloads', tracks: lib.songs });
    playShuffled(lib.songs);
  };
  return (
    <section className="offline-hero" data-testid="offline-hero">
      <p className="offline-hero__kicker cad-kicker">
        <IonIcon icon={cloudOfflineOutline} aria-hidden="true" />
        Offline mode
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
        <button
          type="button"
          className="offline-hero__secondary"
          data-testid="offline-go-online"
          onClick={() => setForceOffline(false)}
        >
          Go online
        </button>
      </div>
    </section>
  );
}
