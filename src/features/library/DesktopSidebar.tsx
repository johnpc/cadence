import { IonIcon } from '@ionic/react';
import {
  home,
  search,
  library,
  book,
  addCircleOutline,
  cloudDownloadOutline,
  chevronBack,
  chevronForward,
} from 'ionicons/icons';
import { NavLink } from 'react-router-dom';
import { LibraryList } from './LibraryList';
import { useSidebarCollapsed } from './useSidebarCollapsed';
import { isExtensionEnabled } from '../../extensions/flags';
import { useForceOffline } from '../settings/useForceOffline';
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

// "Requests" is only reachable when the deploy enables the Lidarr proxy — mirror
// the mobile tab bar (AppTabs) so desktop users have the same entry point.
const REQUESTS_NAV = {
  to: '/requests',
  icon: addCircleOutline,
  label: 'Requests',
  testid: 'nav-requests',
};

// Only shown in Offline mode, so it stays out of the entry bundle (size budget).
const OfflineSidebarNav = lazy(() =>
  import('../offline/OfflineSidebarNav').then((m) => ({ default: m.OfflineSidebarNav })),
);

// Offline mode: the library entry is the Downloads tab, and Requests (a server
// feature) is gone — mirroring the mobile tab bar.
const OFFLINE_LIBRARY_NAV = {
  to: '/library',
  icon: cloudDownloadOutline,
  label: 'Downloads',
  testid: 'nav-library',
};

function navItems(offline: boolean) {
  if (offline) return NAV.map((n) => (n.testid === 'nav-library' ? OFFLINE_LIBRARY_NAV : n));
  return isExtensionEnabled('requests') ? [...NAV, REQUESTS_NAV] : NAV;
}

/** Spotify-style persistent left sidebar, shown only at desktop widths (CSS).
 * Top: primary nav + a collapse toggle. Below: the full Your Library list — or,
 * in Offline mode, the downloaded categories (OfflineSidebarNav).
 * Collapsed, it becomes an icons-only rail so the main area gets more room. */
export function DesktopSidebar() {
  const { collapsed, toggle } = useSidebarCollapsed();
  const { forceOffline } = useForceOffline();
  const nav = navItems(forceOffline);
  return (
    <aside
      className={collapsed ? 'sidebar sidebar--collapsed' : 'sidebar'}
      data-testid="desktop-sidebar"
      data-offline={forceOffline || undefined}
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
        {forceOffline ? (
          <Suspense fallback={null}>
            <OfflineSidebarNav />
          </Suspense>
        ) : (
          <LibraryList />
        )}
      </div>
    </aside>
  );
}
