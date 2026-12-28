import { screen, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./useAudiobookLibrary', () => ({ useAudiobookLibrary: vi.fn() }));
vi.mock('./bookScoresApi', () => ({ getBookScores: vi.fn() }));
vi.mock('../../lib/runtimeConfig', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/runtimeConfig')>()),
  bookScoresEnabled: vi.fn(() => true),
}));
// Ionic's select doesn't render options in jsdom — a native <select> that
// forwards ionChange lets the test pick a sort.
vi.mock('@ionic/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ionic/react')>();
  return {
    ...actual,
    IonSelect: ({
      value,
      onIonChange,
      children,
      ...rest
    }: {
      value?: string;
      onIonChange?: (e: { detail: { value: string } }) => void;
      children: React.ReactNode;
      [k: string]: unknown;
    }) => (
      <select
        {...(rest as Record<string, unknown>)}
        value={value}
        onChange={(e) => onIonChange?.({ detail: { value: e.target.value } })}
      >
        {children}
      </select>
    ),
    IonSelectOption: ({ children, value }: { children: React.ReactNode; value: string }) => (
      <option value={value}>{children}</option>
    ),
  };
});

import { useAudiobookLibrary } from './useAudiobookLibrary';
import { getBookScores } from './bookScoresApi';
import { bookScoresEnabled } from '../../lib/runtimeConfig';
import { Audiobooks } from './Audiobooks';
import { renderWithProviders, stubPlayer } from '../../test/renderWithProviders';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const book = (id: string): JellyfinItem =>
  ({ Id: id, Name: id, Type: 'AudioBook', Album: id, AlbumArtist: 'Someone' }) as JellyfinItem;

function setup(enabled = true) {
  vi.mocked(bookScoresEnabled).mockReturnValue(enabled);
  vi.mocked(useAudiobookLibrary).mockReturnValue({
    books: [book('Circe'), book('Dune'), book('Hogfather')],
    highlights: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  });
  vi.mocked(getBookScores).mockResolvedValue({
    UpdatedAt: '2026-12-28T00:00:00Z',
    Scores: [
      {
        ItemId: 'Dune',
        Rating: 4.3,
        Count: 12345,
        Source: 'hardcover',
        Url: 'https://hardcover.app/books/dune',
      },
      {
        ItemId: 'Hogfather',
        Rating: 4.6,
        Count: 87,
        Source: 'openlibrary',
        Url: 'https://openlibrary.org/works/OL1W',
      },
    ],
  });
  return renderWithProviders(<Audiobooks />, { player: stubPlayer() });
}

const titles = () =>
  screen.getAllByTestId('book-row').map((r) => r.querySelector('.track-row__title')?.textContent);

afterEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
});

describe('Audiobooks community scores', () => {
  it('shows each scored book its mark and offers a Top rated sort', async () => {
    setup();
    expect(await screen.findAllByTestId('book-score')).toHaveLength(2);
    expect(screen.getAllByTestId('book-score').map((m) => m.textContent)).toEqual(['★4.3', '★4.6']);
    expect(screen.getByRole('option', { name: 'Top rated' })).toBeInTheDocument();
  });

  it('Top rated orders the highest community rating first and unscored books last', async () => {
    setup();
    await screen.findAllByTestId('book-score');
    fireEvent.change(screen.getByTestId('audiobook-sort'), { target: { value: 'score' } });
    expect(titles()).toEqual(['Hogfather', 'Dune', 'Circe']);
    // The A–Z letter rail is only for the alphabetical order.
    expect(screen.queryByTestId('letter-rail')).not.toBeInTheDocument();
  });

  it('is entirely absent on a server without the scores feature', () => {
    setup(false);
    expect(screen.getAllByTestId('book-row')).toHaveLength(3);
    expect(screen.queryByTestId('book-score')).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Top rated' })).not.toBeInTheDocument();
    expect(getBookScores).not.toHaveBeenCalled();
  });
});
