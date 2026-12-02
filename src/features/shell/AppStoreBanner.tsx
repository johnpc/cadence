import { IonIcon } from '@ionic/react';
import { close, logoApple } from 'ionicons/icons';
import { APP_STORE_URL } from './appStoreBannerState';
import { useAppStoreBanner } from './useAppStoreBanner';
import './appStoreBanner.css';

/**
 * A slim bar above the whole app, web only, telling visitors Cadence is also a
 * native iPhone/iPad app. Rendered OUTSIDE <IonApp> (App.tsx): ion-app is a
 * containment root, so a fixed element inside it would move with the pushed-down
 * shell. The X is a 44px target; dismissing persists per device.
 */
export function AppStoreBanner() {
  const { state, dismiss } = useAppStoreBanner();
  if (state !== 'shown') return null;
  return (
    <div
      className="store-banner"
      role="complementary"
      aria-label="Cadence on the App Store"
      data-testid="app-store-banner"
    >
      <a
        className="store-banner__link"
        href={APP_STORE_URL}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="app-store-banner-link"
      >
        <IonIcon icon={logoApple} aria-hidden="true" />
        <span>Get the Cadence app on the App Store</span>
      </a>
      <button
        type="button"
        className="store-banner__dismiss"
        aria-label="Dismiss"
        onClick={dismiss}
        data-testid="app-store-banner-dismiss"
      >
        <IonIcon icon={close} aria-hidden="true" />
      </button>
    </div>
  );
}
