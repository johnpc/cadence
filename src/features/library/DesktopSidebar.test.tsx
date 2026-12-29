import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/jellyfinItems', () => ({
  getFavoriteSongs: vi.fn().mockResolvedValue([]),
  getFavoriteAlbums: vi.fn().mockResolvedValue([]),
}));
vi.mock('../../lib/jellyfinArtists', () => ({ getFavoriteArtists: vi.fn().mockResolvedValue([]) }));
vi.mock('../../lib/jellyfinPlaylists', () => ({
  getPlaylists: vi.fn().mockResolvedValue([{ Id: 'p1', Name: 'Road Trip', Type: 'Playlist' }]),
  createPlaylist: vi.fn(),
}));
import { getFavoriteSongs, getFavoriteAlbums } from '../../lib/jellyfinItems';
import { getFavoriteArtists } from '../../lib/jellyfinArtists';
import { getPlaylists } from '../../lib/jellyfinPlaylists';
import { DesktopSidebar } from './DesktopSidebar';
import { writeForceOffline } from '../settings/forceOfflineStore';
import { renderWithProviders } from '../../test/renderWithProviders';

describe('DesktopSidebar', () => {
  beforeEach(() => {
    vi.mocked(getFavoriteSongs).mockResolvedValue([]);
    vi.mocked(getFavoriteAlbums).mockResolvedValue([]);
    vi.mocked(getFavoriteArtists).mockResolvedValue([]);
    vi.mocked(getPlaylists).mockResolvedValue([{ Id: 'p1', Name: 'Road Trip', Type: 'Playlist' }]);
  });
  afterEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    document.body.classList.remove('app-sidebar-collapsed');
    delete window.__CADENCE_CONFIG__;
  });

  it('shows primary nav links to Home, Search, Your Library, and Books', () => {
    renderWithProviders(<DesktopSidebar />);
    // IonRouterLink drives IonRouterOutlet via routerLink (not a raw href) — assert
    // the links render by their testids; the actual navigation is covered by e2e.
    expect(screen.getByTestId('nav-home')).toBeInTheDocument();
    expect(screen.getByTestId('nav-search')).toBeInTheDocument();
    expect(screen.getByTestId('nav-library')).toBeInTheDocument();
    // Audiobooks is reachable at desktop width (was mobile-tab-only before).
    const books = screen.getByTestId('nav-audiobooks');
    expect(books).toBeInTheDocument();
    expect(books).toHaveAttribute('href', '/audiobooks');
  });

  it('hides the Discover link when the server cannot add music', () => {
    renderWithProviders(<DesktopSidebar />);
    expect(screen.queryByTestId('nav-discover')).not.toBeInTheDocument();
  });

  it('shows a Discover link (matching the mobile tab) when the Lidarr proxy is on', () => {
    window.__CADENCE_CONFIG__ = { lidarrProxy: true };
    renderWithProviders(<DesktopSidebar />);
    expect(screen.getByTestId('nav-discover')).toHaveAttribute('href', '/discover');
  });

  it('shows the Discover link when only Deezer import is on', () => {
    window.__CADENCE_CONFIG__ = { deezerImport: true };
    renderWithProviders(<DesktopSidebar />);
    expect(screen.getByTestId('nav-discover')).toBeInTheDocument();
  });

  it('shows the Discover link on a books-only server (book discovery, no music acquisition)', () => {
    window.__CADENCE_CONFIG__ = { bookDiscover: true };
    renderWithProviders(<DesktopSidebar />);
    expect(screen.getByTestId('nav-discover')).toBeInTheDocument();
  });

  it('embeds the library list', async () => {
    renderWithProviders(<DesktopSidebar />);
    await waitFor(() => expect(screen.getByText('Road Trip')).toBeInTheDocument());
    expect(screen.getByTestId('library-list')).toBeInTheDocument();
  });

  it('collapses and expands via the toggle, flagging the body + persisting', async () => {
    renderWithProviders(<DesktopSidebar />);
    const toggle = screen.getByTestId('sidebar-collapse');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(document.body).toHaveClass('app-sidebar-collapsed');
    expect(localStorage.getItem('cadence.sidebar-collapsed')).toBe('1');

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(document.body).not.toHaveClass('app-sidebar-collapsed');
    expect(localStorage.getItem('cadence.sidebar-collapsed')).toBe('0');
  });

  it('restores the collapsed state from storage on mount', () => {
    localStorage.setItem('cadence.sidebar-collapsed', '1');
    renderWithProviders(<DesktopSidebar />);
    expect(screen.getByTestId('sidebar-collapse')).toHaveAttribute('aria-expanded', 'false');
  });

  it('in Offline mode relabels the library link Downloads, hides Discover, and lists the downloads', async () => {
    window.__CADENCE_CONFIG__ = { lidarrProxy: true };
    writeForceOffline(true);
    renderWithProviders(<DesktopSidebar />);
    expect(screen.getByTestId('nav-library')).toHaveTextContent('Downloads');
    expect(screen.queryByTestId('nav-requests')).not.toBeInTheDocument();
    // The offline list is a lazy chunk (entry-bundle budget) — wait for it.
    expect(await screen.findByTestId('offline-sidebar')).toBeInTheDocument();
    expect(screen.queryByTestId('library-list')).not.toBeInTheDocument();
    expect(screen.getByTestId('desktop-sidebar')).toHaveAttribute('data-offline', 'true');
  });
});
