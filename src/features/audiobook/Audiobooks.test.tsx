import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./useAudiobookLibrary', () => ({ useAudiobookLibrary: vi.fn() }));
// IonSearchbar → a plain input so we can type into it in jsdom.
vi.mock('@ionic/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ionic/react')>();
  return {
    ...actual,
    // Ionic fires it once per page entry (deps only refresh the callback), so
    // the stand-in fires once on mount with the latest callback.
    useIonViewDidEnter: (cb: () => void) => {
      const latest = useRef(cb);
      latest.current = cb;
      useEffect(() => latest.current(), []);
    },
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
import { seriesPath } from './seriesRoute';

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

function LocationSink() {
  const l = useLocation();
  return <span data-testid="loc">{l.pathname + l.search}</span>;
}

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

  it('turns into a reading log in the Finished view: finished books only, by year, dated', async () => {
    const doneOn = (id: string, date: string): JellyfinItem =>
      ({ ...book(id), UserData: { Played: true, LastPlayedDate: date } }) as JellyfinItem;
    stub({
      books: [
        doneOn('Kestrel Hour', '2025-03-01T12:00:00.000Z'),
        book('Sapiens'),
        doneOn('Tide Clock', '2026-11-20T12:00:00.000Z'),
      ],
    });
    render();
    await userEvent.click(screen.getByTestId('book-filter-finished'));
    expect(localStorage.getItem('cadence.books.filter')).toBe('finished');
    const rows = screen.getAllByTestId('book-row');
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringContaining('Tide Clock'),
      expect.stringContaining('Kestrel Hour'),
    ]);
    expect(rows[0]).toHaveTextContent('Finished Nov 20, 2026');
    expect(screen.getAllByTestId('finished-year-title').map((h) => h.textContent)).toEqual([
      '2026',
      '2025',
    ]);
    expect(screen.queryByTestId('book-filter-hide-finished')).not.toBeInTheDocument();
    expect(screen.queryByTestId('letter-rail')).not.toBeInTheDocument();
  });

  it('keeps the dates and drops the rail when the log is sorted A–Z or searched', async () => {
    const doneOn = (id: string, date: string): JellyfinItem =>
      ({ ...book(id), UserData: { Played: true, LastPlayedDate: date } }) as JellyfinItem;
    stub({
      books: [
        doneOn('Kestrel Hour', '2025-03-01T12:00:00.000Z'),
        doneOn('Tide Clock', '2026-11-20T12:00:00.000Z'),
      ],
    });
    render();
    await userEvent.click(screen.getByTestId('book-filter-finished'));
    await userEvent.type(screen.getByTestId('audiobook-search'), 'kestrel');
    const rows = screen.getAllByTestId('book-row');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent('Finished Mar 1, 2025');
    expect(screen.queryByTestId('finished-year-title')).not.toBeInTheDocument();
    expect(screen.queryByTestId('letter-rail')).not.toBeInTheDocument();
  });

  it('says so when nothing is finished yet', async () => {
    stub({ books: [book('Dune')] });
    render();
    await userEvent.click(screen.getByTestId('book-filter-finished'));
    expect(screen.getByText('No finished books yet')).toBeInTheDocument();
  });

  it('ignores a remembered Hide finished inside the Finished view', async () => {
    localStorage.setItem('cadence.books.hideFinished', 'on');
    stub({ books: [finished('Dune')] });
    render();
    await userEvent.click(screen.getByTestId('book-filter-finished'));
    expect(screen.getAllByTestId('book-row')).toHaveLength(1);
  });

  it('shows a no-matches note when the search finds nothing', async () => {
    stub({ books: [book('Dune')] });
    render();
    await userEvent.type(screen.getByTestId('audiobook-search'), 'zzz');
    expect(screen.getByTestId('audiobook-no-matches')).toBeInTheDocument();
  });

  it('opens the By series view at a series when the URL names one, then drops the URL focus', () => {
    Element.prototype.scrollIntoView = vi.fn();
    stub({
      books: [
        book('Cibola Burn (The Expanse, Book 4)'),
        book('Leviathan Wakes (The Expanse, Book 1)'),
        book('Dune'),
      ],
    });
    renderWithProviders(
      <>
        <Audiobooks />
        <LocationSink />
      </>,
      { player: stubPlayer(), route: seriesPath('The Expanse') },
    );
    expect(screen.getByTestId('series-sections')).toBeInTheDocument();
    expect(screen.getByTestId('series-section-name')).toHaveTextContent('The Expanse');
    expect(screen.getAllByTestId('book-position').map((b) => b.textContent)).toEqual(['#1', '#4']);
    expect(screen.getByTestId('series-standalone')).toHaveTextContent('Dune');
    expect(screen.queryByTestId('letter-rail')).not.toBeInTheDocument();
    expect(
      document.querySelector('[data-series-section="The Expanse"]')?.scrollIntoView,
    ).toHaveBeenCalled();
    // Consumed once the page settled: the tab URL is plain again, the view stays By series.
    expect(screen.getByTestId('loc')).toHaveTextContent(/^\/audiobooks$/);
  });

  it('falls back to the plain list while searching in the By series view', async () => {
    stub({ books: [book('Cibola Burn (The Expanse, Book 4)'), book('Dune')] });
    renderWithProviders(<Audiobooks />, { player: stubPlayer(), route: seriesPath('The Expanse') });
    await userEvent.type(screen.getByTestId('audiobook-search'), 'dune');
    expect(screen.queryByTestId('series-sections')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('book-row')).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 2, name: 'Results' })).toBeInTheDocument();
  });
});
