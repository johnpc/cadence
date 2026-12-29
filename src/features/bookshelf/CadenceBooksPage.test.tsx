import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders, stubPlayer } from '../../test/renderWithProviders';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

vi.mock('../audiobook/useAudiobookLibrary', () => ({ useAudiobookLibrary: vi.fn() }));
vi.mock('../audiobook/useBookScores', () => ({
  useBookScore: () => null,
  useBookScores: () => ({}),
  useBookScoresEnabled: () => false,
}));
vi.mock('./useBookShelf', () => ({
  useBookShelf: () => ({ shelf: { a: 't' }, ready: true }),
  useBookShelfEnabled: () => true,
  useShelfToggle: (b: { id: string }) => ({ shelved: b.id === 'a', toggle: vi.fn(), busy: false }),
}));
vi.mock('@ionic/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ionic/react')>();
  return {
    ...actual,
    IonSearchbar: ({
      value,
      onIonInput,
      ...rest
    }: {
      value?: string;
      onIonInput?: (e: { detail: { value: string } }) => void;
      [k: string]: unknown;
    }) => (
      <input
        {...(rest as Record<string, unknown>)}
        value={value ?? ''}
        onChange={(e) => onIonInput?.({ detail: { value: e.target.value } })}
      />
    ),
  };
});

import { useAudiobookLibrary } from '../audiobook/useAudiobookLibrary';
import { CadenceBooksPage } from './CadenceBooksPage';

const book = (id: string): JellyfinItem =>
  ({ Id: id, Name: id, Type: 'AudioBook', Album: id, AlbumArtist: 'A' }) as JellyfinItem;
const stub = (over: Partial<ReturnType<typeof useAudiobookLibrary>>) =>
  vi.mocked(useAudiobookLibrary).mockReturnValue({
    books: [],
    highlights: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    ...over,
  });

afterEach(() => {
  vi.resetAllMocks();
});

describe('CadenceBooksPage', () => {
  it('lists every book with an add control, counting the shelf, and searches', async () => {
    stub({ books: [book('a'), book('b'), book('c')] });
    renderWithProviders(<CadenceBooksPage />, { player: stubPlayer() });
    expect(screen.getByTestId('cadence-catalog-intro')).toHaveTextContent(
      '3 books on Cadence · 1 on your bookshelf',
    );
    expect(screen.getAllByTestId('book-row')).toHaveLength(3);
    expect(screen.getByLabelText('Remove a from your bookshelf')).toBeInTheDocument();
    expect(screen.getByLabelText('Add b to your bookshelf')).toBeInTheDocument();
    await userEvent.type(screen.getByTestId('audiobook-search'), 'c');
    expect(screen.getAllByTestId('book-row')).toHaveLength(1);
    await userEvent.type(screen.getByTestId('audiobook-search'), 'zz');
    expect(screen.getByTestId('audiobook-no-matches')).toHaveTextContent('No audiobooks match');
  });

  it('shows the library empty state when the server has no books', () => {
    stub({ books: [] });
    renderWithProviders(<CadenceBooksPage />, { player: stubPlayer() });
    expect(screen.getByText('No audiobooks')).toBeInTheDocument();
  });
});
