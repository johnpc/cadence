import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./useAudiobookLibrary', () => ({ useAudiobookLibrary: vi.fn() }));

import { useAudiobookLibrary } from './useAudiobookLibrary';
import { MoreByAuthor } from './MoreByAuthor';
import { renderWithProviders, stubPlayer } from '../../test/renderWithProviders';
import { groupBooks } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const item = (id: string, author: string): JellyfinItem =>
  ({ Id: id, Name: id, Type: 'AudioBook', Album: id, AlbumArtist: author }) as JellyfinItem;
const library = [
  item('Dune', 'Frank Herbert'),
  item('Dune Messiah', 'Frank Herbert'),
  item('Foundation', 'Isaac Asimov'),
];

const stub = (books: JellyfinItem[]) =>
  vi.mocked(useAudiobookLibrary).mockReturnValue({
    books,
    highlights: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  });

describe('MoreByAuthor', () => {
  it("lists the author's other books under a headline naming them", () => {
    stub(library);
    const dune = groupBooks(library)[0];
    renderWithProviders(<MoreByAuthor book={dune} />, { player: stubPlayer() });
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('More by Frank Herbert');
    expect(screen.getAllByTestId('book-row')).toHaveLength(1);
    expect(screen.getByText('Dune Messiah')).toBeInTheDocument();
  });

  it('renders nothing for an author with one book', () => {
    stub(library);
    const foundation = groupBooks(library)[2];
    renderWithProviders(<MoreByAuthor book={foundation} />, { player: stubPlayer() });
    expect(screen.queryByTestId('more-by-author')).not.toBeInTheDocument();
  });
});
