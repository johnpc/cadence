import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useLocation } from 'react-router-dom';
import { BookRow } from './BookRow';
import { QueryClient } from '@tanstack/react-query';
import { renderWithProviders, stubPlayer } from '../../test/renderWithProviders';
import { markConfigHydrated } from '../../lib/pluginConfigHydration';
import { BOOK_RATINGS_KEY } from './useBookRatings';

vi.mock('./useBookScores', () => ({ useBookScore: vi.fn(() => null) }));
import { useBookScore } from './useBookScores';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

/** Surfaces the router location so a nav assertion can read the pushed path. */
function LocationSink() {
  return <span data-testid="loc">{useLocation().pathname}</span>;
}

const part = (id: string, name: string): JellyfinItem =>
  ({ Id: id, Name: name, Type: 'AudioBook', AlbumArtist: 'Author' }) as JellyfinItem;

const single: Book = {
  id: 's',
  book: part('s', 'Blade Runner'),
  title: 'Blade Runner',
  parts: [part('s', 'Blade Runner')],
};
const multi: Book = {
  id: 'm1',
  book: part('m1', 'The Little Prince'),
  title: 'The Little Prince',
  parts: [part('m1', 'Ch 1'), part('m2', 'Ch 2'), part('m3', 'Ch 3')],
};

describe('BookRow', () => {
  it('a catalog row carries an add-to-bookshelf control named for the book', () => {
    renderWithProviders(<BookRow book={single} addable />, { player: stubPlayer() });
    expect(screen.getByTestId('book-row-shelf')).toHaveAccessibleName(
      'Add Blade Runner to your bookshelf',
    );
  });

  it('a plain row has no inline shelf control', () => {
    renderWithProviders(<BookRow book={single} />, { player: stubPlayer() });
    expect(screen.queryByTestId('book-row-shelf')).toBeNull();
  });

  it('shows the title and author', () => {
    renderWithProviders(<BookRow book={single} />, { player: stubPlayer() });
    expect(screen.getByText('Blade Runner')).toBeInTheDocument();
    expect(screen.getByText('Author')).toBeInTheDocument();
  });

  it('shows a part count for multi-file books', () => {
    renderWithProviders(<BookRow book={multi} />, { player: stubPlayer() });
    expect(screen.getByText(/3 parts/)).toBeInTheDocument();
  });

  it('plays all parts as a queue when the cover is tapped', async () => {
    const playQueue = vi.fn();
    renderWithProviders(<BookRow book={multi} />, { player: stubPlayer({ playQueue }) });
    await userEvent.click(screen.getByTestId('book-row-play'));
    expect(playQueue).toHaveBeenCalledWith(multi.parts, 0);
  });

  it('opens the book detail page when the row body is tapped', async () => {
    renderWithProviders(
      <>
        <BookRow book={multi} />
        <LocationSink />
      </>,
      { player: stubPlayer(), route: '/audiobooks' },
    );
    await userEvent.click(screen.getByTestId('book-row-open'));
    expect(screen.getByTestId('loc')).toHaveTextContent('/audiobook/m1');
  });

  it('marks the row current when a part is playing', () => {
    renderWithProviders(<BookRow book={multi} />, {
      player: stubPlayer({ current: multi.parts[1] }),
    });
    expect(screen.getByTestId('book-row')).toHaveClass('track-row--current');
  });

  it('acts only through its "…" menu — no buttons but cover, body and menu', () => {
    renderWithProviders(<BookRow book={multi} />, { player: stubPlayer() });
    expect(screen.getByTestId('book-row-more')).toHaveAccessibleName(
      'More options for The Little Prince',
    );
    expect(screen.queryByTestId('download-collection')).not.toBeInTheDocument();
    expect(screen.queryByTestId('like-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('book-wanted-toggle')).not.toBeInTheDocument();
    expect(screen.queryByTestId('book-finished-toggle')).not.toBeInTheDocument();
  });

  it('shows a bookmark glyph for a shortlisted (favorited) book', () => {
    const wanted: Book = {
      ...single,
      book: { ...single.book, UserData: { IsFavorite: true } },
    };
    renderWithProviders(<BookRow book={wanted} />, { player: stubPlayer() });
    expect(screen.getByTestId('book-wanted-glyph')).toBeInTheDocument();
    renderWithProviders(<BookRow book={single} />, { player: stubPlayer() });
    expect(screen.getAllByTestId('book-wanted-glyph')).toHaveLength(1);
  });

  it('dates a finished row only in the reading log', () => {
    const done: Book = {
      ...single,
      parts: [
        { ...single.book, UserData: { Played: true, LastPlayedDate: '2026-11-20T12:00:00Z' } },
      ],
    };
    renderWithProviders(<BookRow book={done} dated />, { player: stubPlayer() });
    expect(screen.getByTestId('book-row-finished')).toHaveTextContent('Finished Nov 20, 2026');
    expect(screen.getByTestId('book-row')).not.toHaveTextContent('· Finished');
    renderWithProviders(<BookRow book={done} />, { player: stubPlayer() });
    const plain = screen.getAllByTestId('book-row')[1];
    expect(plain).toHaveTextContent(/· Finished$/);
    expect(screen.getAllByTestId('book-row-finished')).toHaveLength(1);
  });

  it('shows reading progress (% + time left + bar) once started', () => {
    const SEC = 10_000_000;
    const started: Book = {
      id: 'p',
      book: part('p', 'Progress Book'),
      title: 'Progress Book',
      parts: [
        {
          ...part('p', 'Progress Book'),
          RunTimeTicks: 1000 * SEC,
          UserData: { PlaybackPositionTicks: 250 * SEC },
        },
      ],
    };
    renderWithProviders(<BookRow book={started} />, { player: stubPlayer() });
    expect(screen.getByTestId('book-row-progress')).toBeInTheDocument();
    expect(screen.getByText(/25% ·/)).toBeInTheDocument();
    // The book's length (summed run time) sits before the progress.
    expect(screen.getByTestId('book-row-length')).toHaveTextContent('17m');
  });

  it('shows no length when no part reports a run time', () => {
    renderWithProviders(<BookRow book={multi} />, { player: stubPlayer() });
    expect(screen.queryByTestId('book-row-length')).not.toBeInTheDocument();
  });

  it('shows the user’s stars at the end of the meta line when the book is rated', () => {
    window.__CADENCE_CONFIG__ = { bookRatings: true };
    markConfigHydrated();
    const client = new QueryClient();
    client.setQueryData(BOOK_RATINGS_KEY, { s: 4 });
    renderWithProviders(<BookRow book={single} />, { player: stubPlayer(), client });
    expect(screen.getByTestId('book-rating-glyph')).toHaveTextContent('4');
    delete window.__CADENCE_CONFIG__;
  });

  it('shows the community score right after the author when the server has one', () => {
    vi.mocked(useBookScore).mockReturnValueOnce({
      rating: 4.3,
      count: 12345,
      source: 'hardcover',
      url: 'u',
    });
    renderWithProviders(<BookRow book={multi} />, { player: stubPlayer() });
    const meta = screen.getByText('Author', { exact: false }).closest('.book-row__meta-text')!;
    expect(meta.textContent).toMatch(/^Author · ★4\.3 · 3 parts/);
    expect(screen.getByTestId('book-score')).toHaveAttribute(
      'aria-label',
      'Hardcover rating 4.3 from 12,345 readers',
    );
  });

  it('shows no score element for an unscored book', () => {
    renderWithProviders(<BookRow book={single} />, { player: stubPlayer() });
    expect(screen.queryByTestId('book-score')).not.toBeInTheDocument();
  });
});
