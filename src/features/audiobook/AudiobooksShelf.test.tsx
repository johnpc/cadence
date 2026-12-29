import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./useAudiobookLibrary', () => ({ useAudiobookLibrary: vi.fn() }));
vi.mock('./useBookScores', () => ({
  useBookScore: () => null,
  useBookScores: () => ({}),
  useBookScoresEnabled: () => false,
}));
let shelf: Record<string, string> = {};
let ready = true;
vi.mock('../bookshelf/useBookShelf', () => ({
  useBookShelfEnabled: () => true,
  useBookShelf: () => ({ shelf, pending: [], ready }),
  useShelfSeed: vi.fn(),
  useRemovePending: () => ({ remove: vi.fn(), busy: false }),
  useShelfToggle: (b: { id: string }) => ({ shelved: b.id in shelf, toggle: vi.fn(), busy: false }),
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

import { useAudiobookLibrary } from './useAudiobookLibrary';
import { Audiobooks } from './Audiobooks';
import { renderWithProviders, stubPlayer } from '../../test/renderWithProviders';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const TICK = 10_000_000;
const book = (id: string, over: Partial<JellyfinItem> = {}): JellyfinItem =>
  ({
    Id: id,
    Name: id,
    Type: 'AudioBook',
    Album: id,
    RunTimeTicks: 600 * TICK,
    ...over,
  }) as JellyfinItem;
const stub = (books: JellyfinItem[], over: Partial<ReturnType<typeof useAudiobookLibrary>> = {}) =>
  vi.mocked(useAudiobookLibrary).mockReturnValue({
    books,
    highlights: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    ...over,
  });
const render = () => renderWithProviders(<Audiobooks />, { player: stubPlayer() });

afterEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  shelf = {};
  ready = true;
});

describe('Audiobooks with a bookshelf', () => {
  it('waits for the shelf before deciding what to show', () => {
    ready = false;
    stub([book('a')]);
    render();
    expect(screen.queryByTestId('bookshelf-empty')).toBeNull();
    expect(screen.queryByTestId('book-row')).toBeNull();
  });

  it('an empty shelf is an invitation, with the whole catalog one tap away', () => {
    stub([book('a'), book('b')]);
    render();
    expect(screen.getByTestId('bookshelf-empty')).toHaveTextContent(
      'You haven’t added any books to your bookshelf yet.',
    );
    expect(screen.getByTestId('bookshelf-browse-cadence')).toHaveTextContent('2 books');
    expect(screen.queryByTestId('book-row')).toBeNull();
    expect(screen.queryByTestId('audiobook-search')).toBeNull();
  });

  it('lists only the shelf under "Your bookshelf", then the catalog row', () => {
    shelf = { a: 't' };
    stub([book('a'), book('b'), book('c')]);
    render();
    expect(screen.getByText('Your bookshelf')).toBeInTheDocument();
    expect(screen.getAllByTestId('book-row')).toHaveLength(1);
    expect(screen.getByTestId('bookshelf-browse-cadence')).toHaveTextContent('3 books');
    expect(screen.queryByTestId('bookshelf-also-on-cadence')).toBeNull();
  });

  it('a search is tiered: the shelf, then matches elsewhere on Cadence', async () => {
    shelf = { 'Zero Hour': 't' };
    stub([book('Zero Hour'), book('Zero Day'), book('Tide Clock')]);
    render();
    await userEvent.type(screen.getByTestId('audiobook-search'), 'zero');
    expect(screen.getByText('On your bookshelf')).toBeInTheDocument();
    expect(screen.getByTestId('bookshelf-results')).toHaveTextContent('Zero Hour');
    const also = screen.getByTestId('bookshelf-also-on-cadence');
    expect(also).toHaveTextContent('Also on Cadence');
    expect(also).toHaveTextContent('Zero Day');
    expect(also).not.toHaveTextContent('Tide Clock');
    expect(screen.getByLabelText('Add Zero Day to your bookshelf')).toBeInTheDocument();
    // The catalog row steps aside while searching.
    expect(screen.queryByTestId('bookshelf-browse-cadence')).toBeNull();
  });

  it('says when nothing on the shelf matches but Cadence has it', async () => {
    shelf = { 'Tide Clock': 't' };
    stub([book('Zero Day'), book('Tide Clock')]);
    render();
    await userEvent.type(screen.getByTestId('audiobook-search'), 'zero');
    expect(screen.getByTestId('audiobook-no-matches')).toHaveTextContent(
      'Nothing on your bookshelf matches “zero”.',
    );
    expect(screen.getByTestId('bookshelf-also-on-cadence')).toHaveTextContent('Zero Day');
  });

  it('Want to read means shelved but not started; Reading means under way', async () => {
    shelf = { want: 't', reading: 't', done: 't' };
    stub([
      book('want'),
      book('reading', { UserData: { PlaybackPositionTicks: 120 * TICK } }),
      book('done', { UserData: { Played: true } }),
    ]);
    render();
    await userEvent.click(screen.getByTestId('book-filter-wanted'));
    expect(screen.getAllByTestId('book-row').map((r) => r.textContent)).toEqual([
      expect.stringContaining('want'),
    ]);
    await userEvent.click(screen.getByTestId('book-filter-reading'));
    expect(screen.getByText('Reading now')).toBeInTheDocument();
    expect(screen.getAllByTestId('book-row')).toHaveLength(1);
    expect(screen.getByTestId('book-row')).toHaveTextContent('reading');
  });
});
