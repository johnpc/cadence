import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./useAudiobookLibrary', () => ({ useAudiobookLibrary: vi.fn() }));
// IonSearchbar → a plain input so we can type into it in jsdom.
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

const book = (id: string): JellyfinItem =>
  ({ Id: id, Name: id, Type: 'AudioBook', Album: id }) as JellyfinItem;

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
  localStorage.clear();
});

const finished = (id: string): JellyfinItem =>
  ({ ...book(id), UserData: { Played: true } }) as JellyfinItem;
const wanted = (id: string): JellyfinItem =>
  ({ ...book(id), UserData: { IsFavorite: true } }) as JellyfinItem;

const render = () => renderWithProviders(<Audiobooks />, { player: stubPlayer() });

describe('Audiobooks', () => {
  it('shows an empty state when there are no books', () => {
    stub({ books: [] });
    render();
    expect(screen.getByText('No audiobooks')).toBeInTheDocument();
  });

  it('lists all books as grouped book rows', () => {
    stub({ books: [book('Dune'), book('Sapiens')] });
    render();
    expect(screen.getAllByTestId('book-row')).toHaveLength(2);
  });

  it('collapses a multi-file book into a single row', () => {
    const parts = [
      { Id: 'p1', Name: 'Ch 1', Type: 'AudioBook', Album: 'Meditations', IndexNumber: 1 },
      { Id: 'p2', Name: 'Ch 2', Type: 'AudioBook', Album: 'Meditations', IndexNumber: 2 },
    ] as JellyfinItem[];
    stub({ books: parts });
    render();
    expect(screen.getAllByTestId('book-row')).toHaveLength(1);
    expect(screen.getByText(/2 parts/)).toBeInTheDocument();
  });

  it('shows a highlights section for in-progress/favorite books', () => {
    stub({ books: [book('Dune')], highlights: [book('Dune')] });
    render();
    expect(screen.getByTestId('audiobooks-highlights')).toBeInTheDocument();
  });

  it('omits highlights when there are none', () => {
    stub({ books: [book('Dune')], highlights: [] });
    render();
    expect(screen.queryByTestId('audiobooks-highlights')).not.toBeInTheDocument();
  });

  it('filters the list by the search query and hides highlights while searching', async () => {
    stub({ books: [book('Dune'), book('Sapiens')], highlights: [book('Dune')] });
    render();
    await userEvent.type(screen.getByTestId('audiobook-search'), 'dune');
    expect(screen.getAllByTestId('book-row')).toHaveLength(1);
    expect(screen.queryByTestId('audiobooks-highlights')).not.toBeInTheDocument();
  });

  it('indexes an A–Z list with a letter rail, hidden while searching', async () => {
    stub({ books: [book('Dune'), book('Sapiens')] });
    render();
    expect(screen.getByTestId('letter-rail')).toBeInTheDocument();
    await userEvent.type(screen.getByTestId('audiobook-search'), 'dune');
    expect(screen.queryByTestId('letter-rail')).not.toBeInTheDocument();
  });

  it('hides finished books behind the Hide finished chip and remembers it', async () => {
    stub({ books: [finished('Dune'), book('Sapiens')], highlights: [finished('Dune')] });
    render();
    expect(screen.getAllByTestId('book-row')).toHaveLength(2);
    expect(screen.queryByTestId('audiobooks-highlights')).not.toBeInTheDocument(); // finished → gone
    await userEvent.click(screen.getByTestId('book-filter-hide-finished'));
    expect(screen.getAllByTestId('book-row')).toHaveLength(1);
    expect(screen.getByText('Unfinished audiobooks')).toBeInTheDocument();
    expect(localStorage.getItem('cadence.books.hideFinished')).toBe('on');
  });

  it('says so when Hide finished leaves nothing', async () => {
    stub({ books: [finished('Dune')] });
    render();
    await userEvent.click(screen.getByTestId('book-filter-hide-finished'));
    expect(screen.getByText('All finished')).toBeInTheDocument();
  });

  it('shows only the Want to read shortlist in that view', async () => {
    stub({ books: [wanted('Dune'), book('Sapiens')] });
    render();
    await userEvent.click(screen.getByTestId('book-filter-wanted'));
    expect(screen.getAllByTestId('book-row')).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 2, name: 'Want to read' })).toBeInTheDocument();
  });

  it('puts a mark-finished control on Continue listening rows only', () => {
    stub({ books: [book('Dune'), book('Sapiens')], highlights: [book('Dune')] });
    render();
    expect(
      screen
        .getByTestId('audiobooks-highlights')
        .querySelectorAll('[data-testid="book-finished-toggle"]'),
    ).toHaveLength(1);
    expect(screen.getAllByTestId('book-finished-toggle')).toHaveLength(1);
  });

  it('shows a no-matches note when the search finds nothing', async () => {
    stub({ books: [book('Dune')] });
    render();
    await userEvent.type(screen.getByTestId('audiobook-search'), 'zzz');
    expect(screen.getByTestId('audiobook-no-matches')).toBeInTheDocument();
  });
});
