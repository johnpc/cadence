import { IonIcon } from '@ionic/react';
import { cloudOfflineOutline } from 'ionicons/icons';
import { Link } from 'react-router-dom';
import { probeServer } from '../../lib/reachabilityProbe';
import { useOfflineReason } from './useOfflineShell';
import './offlineBanner.css';

/** The one-line band above the offline shell saying WHY the app is offline:
 * Offline mode is on (with the way back: Settings), or the server can't be
 * reached (with a Retry that probes it now — the shell also probes on its
 * own and returns to streaming by itself). Hidden while online or during the
 * launch `pending` window. */
export function OfflineBanner() {
  const reason = useOfflineReason();
  if (!reason) return null;
  return (
    <div className="offline-banner" role="status" data-testid="offline-banner" data-reason={reason}>
      <IonIcon icon={cloudOfflineOutline} aria-hidden="true" />
      {reason === 'forced' ? (
        <span>
          Offline mode is on · Turn off in{' '}
          <Link className="offline-banner__link" to="/settings" data-testid="offline-settings-link">
            Settings
          </Link>
        </span>
      ) : (
        <span>
          You’re offline — showing what’s on this device ·{' '}
          <button
            type="button"
            className="offline-banner__link offline-banner__button"
            data-testid="offline-retry"
            onClick={() => void probeServer()}
          >
            Retry
          </button>
        </span>
      )}
    </div>
  );
}
