import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BookHeader } from './BookHeader';
import { renderWithProviders, stubPlayer } from '../../test/renderWithProviders';
import { markConfigHydrated } from '../../lib/pluginConfigHydration';

vi.mock('./useBookScores', () => ({ useBookScore: vi.fn(() => null) }));
import { useBookScore } from './useBookScores';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const SEC = 10_000_000;
const part = (over: Partial<JellyfinItem>): JellyfinItem =>
  ({ Id: 'p', Name: 'Book', Type: 'AudioBook', AlbumArtist: 'Author', ...over }) as JellyfinItem;

const unstarted: Book = {
  id: 'b',
  title: 'Dune',
  book: part({}),
  parts: [part({ Id: 'p0' }), part({ Id: 'p1' })],
};

describe('BookHeader', () => {
  it('shows title, author and a part count', () => {
    renderWithProviders(<BookHeader book={unstarted} />, { player: stubPlayer() });
    expect(screen.getByTestId('book-title')).toHaveTextContent('Dune');
    expect(screen.getByText('Author')).toBeInTheDocument();
    expect(screen.getByTestId('book-progress-label')).toHaveTextContent('2 parts');
  });

  it('offers Play (from the start) for an unstarted book', async () => {
    const playQueue = vi.fn();
    renderWithProviders(<BookHeader book={unstarted} />, { player: stubPlayer({ playQueue }) });
    expect(screen.getByTestId('book-play')).toHaveTextContent('Play');
    await userEvent.click(screen.getByTestId('book-play'));
    expect(playQueue).toHaveBeenCalledWith(unstarted.parts, 0);
  });

  it('has no separate heart — the bookmark is the favorite', () => {
    renderWithProviders(<BookHeader book={unstarted} />, { player: stubPlayer() });
    expect(screen.queryByTestId('like-button')).not.toBeInTheDocument();
  });

  it('offers mark-as-finished and Want to read controls', () => {
    renderWithProviders(<BookHeader book={unstarted} />, { player: stubPlayer() });
    expect(screen.getByTestId('book-finished-toggle')).toHaveAccessibleName('Mark as finished');
    expect(screen.getByTestId('book-wanted-toggle')).toHaveAccessibleName('Add to Want to read');
  });

  it('with a bookshelf, the shortlist button is the shelf toggle', () => {
    window.__CADENCE_CONFIG__ = { bookShelf: true };
    markConfigHydrated();
    renderWithProviders(<BookHeader book={unstarted} />, { player: stubPlayer() });
    expect(screen.getByTestId('book-shelf-toggle')).toHaveAccessibleName('Add to your bookshelf');
    expect(screen.queryByTestId('book-wanted-toggle')).toBeNull();
    window.__CADENCE_CONFIG__ = {};
  });

  it('shows the finish date with a way to change it, only once finished', () => {
    const done: Book = {
      ...unstarted,
      parts: [
        part({ Id: 'p0', UserData: { Played: true, LastPlayedDate: '2026-12-06T12:00:00Z' } }),
      ],
    };
    renderWithProviders(<BookHeader book={done} />, { player: stubPlayer() });
    // One line says it all: the date in the meta, "Change date" right after it.
    expect(screen.getByTestId('book-progress-label')).toHaveTextContent('Finished Dec 6, 2026');
    expect(screen.getByTestId('book-finished-date')).toHaveTextContent('Change date');
    renderWithProviders(<BookHeader book={unstarted} />, { player: stubPlayer() });
    expect(screen.getAllByTestId('book-finished-date')).toHaveLength(1);
  });

  it('offers Resume (jumping to the first unfinished part) for a started book', async () => {
    const playQueue = vi.fn();
    const started: Book = {
      id: 'b',
      title: 'Dune',
      book: part({}),
      parts: [
        part({ Id: 'p0', RunTimeTicks: 100 * SEC, UserData: { Played: true } }),
        part({ Id: 'p1', RunTimeTicks: 100 * SEC, UserData: { PlaybackPositionTicks: 20 * SEC } }),
      ],
    };
    renderWithProviders(<BookHeader book={started} />, { player: stubPlayer({ playQueue }) });
    expect(screen.getByTestId('book-play')).toHaveTextContent('Resume');
    await userEvent.click(screen.getByTestId('book-play'));
    expect(playQueue).toHaveBeenCalledWith(started.parts, 1); // first unfinished part
  });

  it('spells the community score out under the meta line, naming the source', () => {
    vi.mocked(useBookScore).mockReturnValueOnce({
      rating: 4.51,
      count: 10387,
      source: 'hardcover',
      url: 'https://hardcover.app/books/dune',
    });
    renderWithProviders(<BookHeader book={unstarted} />, { player: stubPlayer() });
    expect(screen.getByTestId('book-score-line')).toHaveTextContent(
      '4.5 · 10,387 ratings on Hardcover',
    );
    expect(screen.getByTestId('book-score-source')).toHaveAttribute(
      'href',
      'https://hardcover.app/books/dune',
    );
  });

  it('drops the series text from the heading when the title spells a series', () => {
    const inSeries: Book = {
      ...unstarted,
      title: 'Cibola Burn (The Expanse, Book 4)',
      book: part({ Name: 'Cibola Burn (The Expanse, Book 4)' }),
    };
    renderWithProviders(<BookHeader book={inSeries} />, { player: stubPlayer() });
    expect(screen.getByTestId('book-title')).toHaveTextContent(/^Cibola Burn$/);
    expect(screen.getByTestId('book-series-line')).toHaveTextContent('Book 4 of The Expanse');
  });

  it('shows no score line for an unscored book', () => {
    renderWithProviders(<BookHeader book={unstarted} />, { player: stubPlayer() });
    expect(screen.queryByTestId('book-score-line')).not.toBeInTheDocument();
  });
});

describe('BookHeader — bookmarks', () => {
  it('counts the book’s bookmarks in the meta line and offers Bookmark here only while playing', async () => {
    const { markConfigHydrated } = await import('../../lib/pluginConfigHydration');
    const { QueryClient } = await import('@tanstack/react-query');
    const { bookBookmarksKey } = await import('./useBookBookmarks');
    window.__CADENCE_CONFIG__ = { bookBookmarks: true };
    markConfigHydrated();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const bm = (id: string, at: number) => ({
      Id: id,
      ItemId: 'b',
      PartId: 'p0',
      PositionSeconds: at,
      GlobalSeconds: at,
      Chapter: null,
      Note: null,
      CreatedAt: '',
    });
    client.setQueryData(bookBookmarksKey('b'), [bm('x', 10), bm('y', 20), bm('z', 30)]);
    renderWithProviders(<BookHeader book={unstarted} />, { player: stubPlayer(), client });
    expect(screen.getByTestId('book-progress-label')).toHaveTextContent('2 parts · 3 bookmarks');
    expect(screen.queryByTestId('book-bookmark-here')).toBeNull();

    renderWithProviders(<BookHeader book={unstarted} />, {
      player: stubPlayer({ current: unstarted.parts[1], queue: unstarted.parts }),
      progress: { position: 5, duration: 100 },
      client,
    });
    expect(screen.getByTestId('book-bookmark-here')).toBeInTheDocument();
    delete window.__CADENCE_CONFIG__;
  });
});
