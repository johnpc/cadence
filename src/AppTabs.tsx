import { IonRouterOutlet, IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel } from '@ionic/react';
import { home, search, library, compassOutline, book, cloudDownloadOutline } from 'ionicons/icons';
import { NowPlayingBar } from './features/player/NowPlayingBar';
import { NowPlayingAnnouncer } from './features/player/NowPlayingAnnouncer';
import { LazyBookmarkEditorHost } from './features/audiobook/LazyBookmarkEditorHost';
import { DesktopSidebar } from './features/library/DesktopSidebar';
import { OfflineBanner } from './features/shell/OfflineBanner';
import { LazyKeyboardShortcutsHelp } from './features/shell/LazyKeyboardShortcutsHelp';
import { useKeyboardOpen } from './features/shell/useKeyboardOpen';
import { useShellChrome } from './features/shell/useShellChrome';
import { useOfflineShell } from './features/shell/useOfflineShell';
import { useScrollToTopOnRetap } from './features/shell/useScrollToTopOnRetap';
import { useDiscoverTab } from './features/shell/discoverTab';
import { useWidgetSync } from './features/widget/useWidgetSync';
import { appRouteList } from './appRouteList';
import { useBooksTabLabel } from './features/bookshelf/useBooksTabLabel';
import './appTabs.css';

/**
 * The signed-in shell: a Spotify-style bottom tab bar over Home / Search / Your
 * Library, a persistent mini-player, and (on desktop) a left sidebar. There is
 * deliberately NO full-library scroll — discovery is driven by recommendations
 * (Home), Search, and playlists/likes (Library). Settings is reachable from Your
 * Library, not a tab. Detail pages are code-split (lazyPages). IonRouterOutlet
 * MUST be a direct child of IonTabs (Ionic inspects its direct children).
 *
 * The shell has two modes (ShellMode, useOfflineShell): `streaming`, and
 * `offline` where the same four tabs become the on-device player — an offline
 * Home, downloads-only Search, "Downloads" in place of Your Library, downloaded
 * Books; Discover (server-only) hides. IonTabs is KEYED by the mode so a change
 * remounts the whole tab shell: Ionic's router outlet caches each tab's page
 * element per view item and swapping the component inside a mounted route
 * leaves stale/invisible pages (a dead Back button in Settings, the Search tab
 * showing Downloads). A fresh outlet renders the current URL with the right
 * pages. The player engine lives above this component and the player chrome
 * beside the tabs, so neither audio nor the now-playing screen is affected.
 */
export function AppTabs() {
  // body sidebar class + "/" search hotkey + "?" shortcuts-help overlay state
  const { helpOpen, setHelpOpen } = useShellChrome();
  // Re-tapping the active tab scrolls that view to the top (iOS/Spotify).
  const retap = useScrollToTopOnRetap();
  // The Discover tab only appears where the server can add music (Lidarr proxy
  // or Deezer import). Decided once per session (useDiscoverTab) so the bar
  // never flips 4↔5 tabs.
  const canDiscover = useDiscoverTab();
  const booksLabel = useBooksTabLabel();
  // Keep the iOS "Continue listening" widget fed (no-op off native iOS). Deep
  // links are routed at the root (AppRoutes) so they work while signed out too.
  useWidgetSync();
  const mode = useOfflineShell();
  const offline = mode === 'offline';
  // Ionic hides the tab bar while the keyboard is up; the mini-player steps
  // aside with it (see appTabs.css) instead of floating a tab bar's height
  // above the keyboard.
  const keyboardOpen = useKeyboardOpen();
  return (
    <>
      <OfflineBanner />
      <NowPlayingAnnouncer />
      <LazyKeyboardShortcutsHelp open={helpOpen} onClose={() => setHelpOpen(false)} />
      <DesktopSidebar />
      <IonTabs key={mode}>
        <IonRouterOutlet>{appRouteList(mode)}</IonRouterOutlet>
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
            <IonLabel>{booksLabel}</IonLabel>
          </IonTabButton>
          {canDiscover && !offline && (
            <IonTabButton tab="discover" href="/discover" onClick={retap('/discover')}>
              <IonIcon aria-hidden="true" icon={compassOutline} />
              <IonLabel>Discover</IonLabel>
            </IonTabButton>
          )}
        </IonTabBar>
      </IonTabs>
      {/* Outside the keyed IonTabs on purpose: the mini-player and the full player
          are not part of the tab shell, so a shell swap (going offline mid-listen)
          leaves them exactly as they were. Fixed-positioned, so layout is the same. */}
      <div
        className={`apptabs__npbar${keyboardOpen ? ' apptabs__npbar--keyboard' : ''}`}
        data-testid="now-playing-dock"
      >
        <NowPlayingBar />
      </div>
      {/* The bookmark note editor, once for the whole app: "Add note" on the
          bookmark toast (from the player or a book's page) opens it here. */}
      <LazyBookmarkEditorHost />
    </>
  );
}
