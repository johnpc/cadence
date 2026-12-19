import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./useOfflineLibrary', () => ({ useOfflineLibrary: vi.fn() }));
vi.mock('../audiobook/BookRow', () => ({
  BookRow: ({ book }: { book: { title: string } }) => (
    <div data-testid="book-row">{book.title}</div>
  ),
}));
import { useOfflineLibrary } from './useOfflineLibrary';
import { OfflineBooksPage } from './OfflineBooksPage';
import { renderWithProviders } from '../../test/renderWithProviders';

const empty = { songs: [], albums: [], artists: [], audiobooks: [], playlists: [] };

afterEach(() => {
  vi.resetAllMocks();
});

describe('OfflineBooksPage', () => {
  it('says there are no downloaded books when none are', () => {
    vi.mocked(useOfflineLibrary).mockReturnValue(empty);
    renderWithProviders(<OfflineBooksPage />);
    expect(screen.getByText('No downloaded books')).toBeInTheDocument();
    expect(screen.queryByTestId('offline-books')).not.toBeInTheDocument();
  });

  it('lists only the downloaded books', () => {
    vi.mocked(useOfflineLibrary).mockReturnValue({
      ...empty,
      audiobooks: [
        { id: 'a', title: 'Hogfather', book: { Id: 'a' } as never, parts: [] },
        { id: 'b', title: 'Mort', book: { Id: 'b' } as never, parts: [] },
      ],
    });
    renderWithProviders(<OfflineBooksPage />);
    expect(screen.getByTestId('offline-books')).toBeInTheDocument();
    expect(screen.getAllByTestId('book-row').map((r) => r.textContent)).toEqual([
      'Hogfather',
      'Mort',
    ]);
    expect(screen.getByRole('heading', { level: 1, name: 'Books' })).toBeInTheDocument();
  });
});
