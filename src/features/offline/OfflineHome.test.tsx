import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./useOfflineLibrary', () => ({ useOfflineLibrary: vi.fn() }));
vi.mock('./OfflineTile', () => ({
  OfflineTile: ({ group, kind }: { group: { title: string }; kind: string }) => (
    <div data-testid="offline-tile">
      {kind}:{group.title}
    </div>
  ),
}));
vi.mock('../audiobook/BookRow', () => ({
  BookRow: ({ book }: { book: { title: string } }) => (
    <div data-testid="book-row">{book.title}</div>
  ),
}));
import { useOfflineLibrary } from './useOfflineLibrary';
import { OfflineHome } from './OfflineHome';
import { touchRecentPlay } from '../library/recentPlays';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { OfflineLibrary } from './offlineLibraryData';
import type { OfflineGroup } from './offlineGroups';

const group = (id: string, round = false): OfflineGroup => ({
  id,
  title: id,
  subtitle: '1 song',
  tracks: [{ Id: `${id}-t`, Name: 't', Type: 'Audio' } as never],
  art: { Id: id } as never,
  round,
});
const empty: OfflineLibrary = { songs: [], albums: [], artists: [], audiobooks: [], playlists: [] };

afterEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
});

describe('OfflineHome', () => {
  it('shows the hero and the empty guidance when nothing is downloaded', () => {
    vi.mocked(useOfflineLibrary).mockReturnValue(empty);
    renderWithProviders(<OfflineHome />);
    expect(screen.getByTestId('offline-home')).toBeInTheDocument();
    expect(screen.getByTestId('offline-hero')).toBeInTheDocument();
    expect(screen.queryByTestId('offline-tile')).not.toBeInTheDocument();
    expect(screen.getByTestId('offline-home-settings')).toHaveAttribute('router-link', '/settings');
  });

  it('builds every shelf from the downloaded library, with Jump back in from recent plays', () => {
    touchRecentPlay('Dune', 5);
    vi.mocked(useOfflineLibrary).mockReturnValue({
      songs: [{ Id: 's', Name: 'S', Type: 'Audio' } as never],
      albums: [group('Dune')],
      artists: [group('Zimmer', true)],
      playlists: [group('Mix')],
      audiobooks: [{ id: 'b', title: 'Hogfather', book: { Id: 'b' } as never, parts: [] }],
    });
    renderWithProviders(<OfflineHome />);
    expect(screen.getByTestId('offline-jump-back-in')).toHaveTextContent('album:Dune');
    expect(screen.getByTestId('offline-playlists-shelf')).toHaveTextContent('playlist:Mix');
    expect(screen.getByTestId('offline-albums-shelf')).toHaveTextContent('album:Dune');
    expect(screen.getByTestId('offline-artists-shelf')).toHaveTextContent('artist:Zimmer');
    expect(screen.getByTestId('offline-books-shelf')).toHaveTextContent('Hogfather');
    expect(screen.getByTestId('offline-summary')).toHaveTextContent(
      '1 song · 1 album · 1 playlist · 1 audiobook on this device.',
    );
  });
});
