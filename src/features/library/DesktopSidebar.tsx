import { IonIcon } from '@ionic/react';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import {
  home,
  search,
  library,
  book,
  compassOutline,
  cloudDownloadOutline,
  chevronBack,
  chevronForward,
} from 'ionicons/icons';
import { NavLink } from 'react-router-dom';
import { LibraryList } from './LibraryList';
import { useSidebarCollapsed } from './useSidebarCollapsed';
import { useBooksTabLabel } from '../bookshelf/useBooksTabLabel';
import { isExtensionEnabled } from '../../extensions/flags';
import { useShellMode } from '../shell/useOfflineShell';
import { lazy, Suspense } from 'react';
import './desktopSidebar.css';

const NAV = [
  { to: '/home', icon: home, label: 'Home', testid: 'nav-home' },
  { to: '/search', icon: search, label: 'Search', testid: 'nav-search' },
  { to: '/library', icon: library, label: 'Your Library', testid: 'nav-library' },
  // Audiobooks: mirror the mobile tab bar's "Books" entry so the tab is reachable
  // at desktop width too (it was previously mobile-tab-only, unreachable here).
  { to: '/audiobooks', icon: book, label: 'Books', testid: 'nav-audiobooks' },
];

// "Discover" is only reachable when the server can add music (Lidarr proxy or
// Deezer import) — mirror the mobile tab bar (AppTabs) so desktop users have the
// same entry point.
const DISCOVER_NAV = {
  to: '/discover',
  icon: compassOutline,
  label: 'Discover',
  testid: 'nav-discover',
};

// Only shown in Offline mode, so it stays out of the entry bundle (size budget).
const OfflineSidebarNav = lazy(() =>
  import('../offline/OfflineSidebarNav').then((m) => ({ default: m.OfflineSidebarNav })),
);

// Offline shell: the library entry is the Downloads tab, and Discover (a server
// feature) is gone — mirroring the mobile tab bar.
const OFFLINE_LIBRARY_NAV = {
  to: '/library',
  icon: cloudDownloadOutline,
  label: 'Downloads',
  testid: 'nav-library',
};

function navItems(offline: boolean) {
  if (offline) return NAV.map((n) => (n.testid === 'nav-library' ? OFFLINE_LIBRARY_NAV : n));
  // Discover: music acquisition OR book discovery — the same rule as the tab bar.
  const discover = isExtensionEnabled('discover') || isExtensionEnabled('bookDiscover');
  return discover ? [...NAV, DISCOVER_NAV] : NAV;
}

/** Spotify-style persistent left sidebar, shown only at desktop widths (CSS).
 * Top: primary nav + a collapse toggle. Below: the full Your Library list — or,
 * in the offline shell, the downloaded categories (OfflineSidebarNav).
 * Collapsed, it becomes an icons-only rail so the main area gets more room. */
export function DesktopSidebar() {
  const { collapsed, toggle } = useSidebarCollapsed();
  const offline = useShellMode() === 'offline';
  const booksLabel = useBooksTabLabel();
  // "Books" becomes "Your Bookshelf" once the server is known to keep one.
  const nav = navItems(offline).map((n) =>
    n.testid === 'nav-audiobooks' ? { ...n, label: booksLabel } : n,
  );
  return (
    <aside
      className={collapsed ? 'sidebar sidebar--collapsed' : 'sidebar'}
      data-testid="desktop-sidebar"
      data-offline={offline || undefined}
    >
      <button
        type="button"
        className="sidebar__collapse"
        data-testid="sidebar-collapse"
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!collapsed}
        onClick={toggle}
      >
        <IonIcon icon={collapsed ? chevronForward : chevronBack} aria-hidden="true" />
      </button>
      <nav className="sidebar__nav">
        {nav.map((n) => (
          <NavLink
            key={n.to}
            className="sidebar__link"
            activeClassName="sidebar__link--on"
            to={n.to}
            data-testid={n.testid}
            title={n.label}
          >
            <IonIcon icon={n.icon} aria-hidden="true" />
            <span className="sidebar__label">{n.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar__library">
        {offline ? (
          <ErrorBoundary variant="content" resetKey={String(offline)}>
            <Suspense fallback={null}>
              <OfflineSidebarNav />
            </Suspense>
          </ErrorBoundary>
        ) : (
          <LibraryList />
        )}
      </div>
    </aside>
  );
}
