import { IonButton, IonIcon } from '@ionic/react';
import { settingsOutline } from 'ionicons/icons';
import { BarPage } from '../../components/barPage/BarPage';
import { OfflineLibrary } from './OfflineLibrary';

/** The downloads as a tab root: an iPod-style browser of downloaded content
 * that needs no server. While Offline mode is on it IS the library tab
 * ("Downloads", in place of Your Library); when the server merely drops out it
 * is reached from the offline banner at /offline. Carries its own Settings
 * gear, so the "Offline mode" toggle stays reachable and the mode can always be
 * turned back off. Settings is offline-safe (reads local prefs only). */
export function OfflineLibraryPage() {
  return (
    <BarPage
      kind="tab-root"
      title="Downloads"
      end={
        <IonButton routerLink="/settings" data-testid="offline-settings">
          <IonIcon slot="icon-only" icon={settingsOutline} aria-label="Settings" />
        </IonButton>
      }
    >
      <OfflineLibrary />
    </BarPage>
  );
}
