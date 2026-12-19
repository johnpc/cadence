import { IonRouterOutlet, IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel } from '@ionic/react';
import {
  home,
  search,
  library,
  addCircleOutline,
  book,
  cloudDownloadOutline,
} from 'ionicons/icons';
import { NowPlayingBar } from './features/player/NowPlayingBar';
import { NowPlayingAnnouncer } from './features/player/NowPlayingAnnouncer';
import { DesktopSidebar } from './features/library/DesktopSidebar';
import { OfflineBanner } from './features/shell/OfflineBanner';
import { LazyKeyboardShortcutsHelp } from './features/shell/LazyKeyboardShortcutsHelp';
import { useShellChrome } from './features/shell/useShellChrome';
import { useOfflineShell } from './features/shell/useOfflineShell';
import { useScrollToTopOnRetap } from './features/shell/useScrollToTopOnRetap';
import { useRequestsTab } from './features/shell/requestsTab';
import { useWidgetSync } from './features/widget/useWidgetSync';
import { appRouteList } from './appRouteList';
import './appTabs.css';

/**
 * The signed-in shell: a Spotify-style bottom tab bar over Home / Search / Your
 * Library, a persistent mini-player, and (on desktop) a left sidebar. There is
 * deliberately NO full-library scroll — discovery is driven by recommendations
 * (Home), Search, and playlists/likes (Library). Settings is reachable from Your
 * Library, not a tab. Detail pages are code-split (lazyPages). IonRouterOutlet
 * MUST be a direct child of IonTabs (Ionic inspects its direct children).
 *
 * With Offline mode on (useOfflineShell) the same four tabs become the
 * on-device player: an offline Home, downloads-only Search, "Downloads" in
 * place of Your Library, and downloaded Books; Requests (server-only) hides.
 */
export function AppTabs() {
  // body sidebar class + "/" search hotkey + "?" shortcuts-help overlay state
  const { helpOpen, setHelpOpen } = useShellChrome();
  // Re-tapping the active tab scrolls that view to the top (iOS/Spotify).
  const retap = useScrollToTopOnRetap();
  // The Requests tab only appears where the Lidarr proxy is deployed. It is
  // decided once per session (useRequestsTab) so the bar never flips 4↔5 tabs.
  const canRequest = useRequestsTab();
  // Keep the iOS "Continue listening" widget fed (no-op off native iOS). Deep
  // links are routed at the root (AppRoutes) so they work while signed out too.
  useWidgetSync();
  const offline = useOfflineShell();
  return (
    <>
      <OfflineBanner />
      <NowPlayingAnnouncer />
      <LazyKeyboardShortcutsHelp open={helpOpen} onClose={() => setHelpOpen(false)} />
      <DesktopSidebar />
      <IonTabs>
        <div className="apptabs__npbar" slot="bottom">
          <NowPlayingBar />
        </div>
        <IonRouterOutlet>{appRouteList({ offline })}</IonRouterOutlet>
        <IonTabBar slot="bottom" data-offline={offline || undefined}>
          <IonTabButton tab="home" href="/home" onClick={retap('/home')}>
            <IonIcon aria-hidden="true" icon={home} />
            <IonLabel>Home</IonLabel>
          </IonTabButton>
          <IonTabButton tab="search" href="/search" onClick={retap('/search')}>
            <IonIcon aria-hidden="true" icon={search} />
            <IonLabel>Search</IonLabel>
          </IonTabButton>
          <IonTabButton tab="library" href="/library" onClick={retap('/library')}>
            <IonIcon aria-hidden="true" icon={offline ? cloudDownloadOutline : library} />
            <IonLabel>{offline ? 'Downloads' : 'Your Library'}</IonLabel>
          </IonTabButton>
          <IonTabButton tab="audiobooks" href="/audiobooks" onClick={retap('/audiobooks')}>
            <IonIcon aria-hidden="true" icon={book} />
            <IonLabel>Books</IonLabel>
          </IonTabButton>
          {canRequest && !offline && (
            <IonTabButton tab="requests" href="/requests" onClick={retap('/requests')}>
              <IonIcon aria-hidden="true" icon={addCircleOutline} />
              <IonLabel>Requests</IonLabel>
            </IonTabButton>
          )}
        </IonTabBar>
      </IonTabs>
    </>
  );
}
