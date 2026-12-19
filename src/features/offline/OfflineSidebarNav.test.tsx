import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./useOfflineLibrary', () => ({ useOfflineLibrary: vi.fn() }));
import { useOfflineLibrary } from './useOfflineLibrary';
import { OfflineSidebarNav } from './OfflineSidebarNav';
import { renderWithProviders } from '../../test/renderWithProviders';

const empty = { songs: [], albums: [], artists: [], audiobooks: [], playlists: [] };

afterEach(() => {
  vi.resetAllMocks();
});

describe('OfflineSidebarNav', () => {
  it('says so when nothing is downloaded', () => {
    vi.mocked(useOfflineLibrary).mockReturnValue(empty);
    renderWithProviders(<OfflineSidebarNav />);
    expect(screen.getByText('Nothing downloaded yet.')).toBeInTheDocument();
    expect(screen.queryByTestId('offline-sidebar-section')).not.toBeInTheDocument();
  });

  it('lists only the non-empty categories with counts, linking to their section', () => {
    vi.mocked(useOfflineLibrary).mockReturnValue({
      ...empty,
      songs: [{ Id: 'a' }, { Id: 'b' }] as never,
      albums: [{ id: 'al' }] as never,
    });
    renderWithProviders(<OfflineSidebarNav />);
    const rows = screen.getAllByTestId('offline-sidebar-section');
    expect(rows.map((r) => r.textContent)).toEqual(['Albums1', 'Songs2']);
    expect(rows[0]).toHaveAttribute('href', '/library?section=albums');
  });
});
