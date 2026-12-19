import { IonIcon } from '@ionic/react';
import { cloudOfflineOutline } from 'ionicons/icons';
import { Link } from 'react-router-dom';
import { useReachability } from './useOnlineStatus';
import { useForceOffline } from '../settings/useForceOffline';
import { offlineBannerState } from './offlineBannerState';
import './offlineBanner.css';

/** A slim banner shown while the app is offline (the server is unreachable OR
 * the user forced offline mode in Settings), so failed loads read as "no
 * connection" rather than a broken app. When the server merely dropped out it
 * points at the downloads and offers a one-tap switch into Offline mode (the
 * whole app becomes the on-device player); when the mode is on it says so and
 * points at Settings to turn it off. Never shows during the launch `pending`
 * window, so a cold start doesn't flash the banner before the first request can
 * land — unless offline mode is forced, which is intentional and immediate. */
export function OfflineBanner() {
  const reachability = useReachability();
  const { forceOffline, setForceOffline } = useForceOffline();
  const state = offlineBannerState(forceOffline, reachability);
  if (state === 'hidden') return null;
  return (
    <div className="offline-banner" role="status" data-testid="offline-banner" data-state={state}>
      <IonIcon icon={cloudOfflineOutline} aria-hidden="true" />
      {state === 'offline-mode' ? (
        <span>
          Offline mode is on · Turn off in{' '}
          <Link className="offline-banner__link" to="/settings" data-testid="offline-settings-link">
            Settings
          </Link>
        </span>
      ) : (
        <span>
          You’re offline — browse your{' '}
          <Link className="offline-banner__link" to="/offline" data-testid="offline-downloads-link">
            downloads
          </Link>
          , or{' '}
          <button
            type="button"
            className="offline-banner__link offline-banner__button"
            data-testid="offline-switch"
            onClick={() => setForceOffline(true)}
          >
            switch to Offline mode
          </button>
          .
        </span>
      )}
    </div>
  );
}
