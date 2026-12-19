import { IonButton, IonIcon } from '@ionic/react';
import { settingsOutline } from 'ionicons/icons';
import { BarPage } from '../../components/barPage/BarPage';
import { greeting } from '../home/greeting';
import { OfflineHero } from './OfflineHero';
import { OfflineShelf } from './OfflineShelf';
import { OfflineBooksShelf } from './OfflineBooksShelf';
import { asShelfItems } from './offlineJumpBackIn';
import { useOfflineLibrary } from './useOfflineLibrary';
import { useOfflineRecents } from './useOfflineRecents';
import '../home/home.css';

/** Home while Offline mode is on: the same greeting, but every shelf is built
 * from what is downloaded — jump back in, playlists, albums, artists, books —
 * and nothing asks the server for anything. The small library is browsable at
 * a glance; "Show all" opens the Downloads tab on that category. */
export function OfflineHome() {
  const lib = useOfflineLibrary();
  const recents = useOfflineRecents(lib);
  return (
    <BarPage
      kind="tab-root"
      title={greeting(new Date().getHours())}
      end={
        <IonButton routerLink="/settings" data-testid="offline-home-settings">
          <IonIcon slot="icon-only" icon={settingsOutline} aria-label="Settings" />
        </IonButton>
      }
    >
      <div className="home__body" data-testid="offline-home">
        <OfflineHero lib={lib} />
        <OfflineShelf title="Jump back in" items={recents} testId="offline-jump-back-in" />
        <OfflineShelf
          title="Playlists"
          items={asShelfItems(lib.playlists, 'playlist')}
          seeAllHref="/library?section=playlists"
          testId="offline-playlists-shelf"
        />
        <OfflineShelf
          title="Albums"
          items={asShelfItems(lib.albums, 'album')}
          seeAllHref="/library?section=albums"
          testId="offline-albums-shelf"
        />
        <OfflineShelf
          title="Artists"
          items={asShelfItems(lib.artists, 'artist')}
          seeAllHref="/library?section=artists"
          testId="offline-artists-shelf"
        />
        <OfflineBooksShelf books={lib.audiobooks} />
      </div>
    </BarPage>
  );
}
