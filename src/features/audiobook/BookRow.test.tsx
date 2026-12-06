import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useLocation } from 'react-router-dom';
import { BookRow } from './BookRow';
import { renderWithProviders, stubPlayer } from '../../test/renderWithProviders';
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

  it('offers a download-all control for the whole book', () => {
    renderWithProviders(<BookRow book={multi} />, { player: stubPlayer() });
    expect(screen.getByTestId('download-collection')).toBeInTheDocument();
  });

  it('has no heart of its own — the Want to read bookmark is the favorite', () => {
    renderWithProviders(<BookRow book={multi} />, { player: stubPlayer() });
    expect(screen.queryByTestId('like-button')).not.toBeInTheDocument();
  });

  it('offers a Want to read bookmark on a library row (no mark-finished)', () => {
    renderWithProviders(<BookRow book={multi} />, { player: stubPlayer() });
    expect(screen.getByTestId('book-wanted-toggle')).toBeInTheDocument();
    expect(screen.queryByTestId('book-finished-toggle')).not.toBeInTheDocument();
  });

  it('swaps the bookmark for mark-finished on a finishable (Continue listening) row', () => {
    renderWithProviders(<BookRow book={multi} finishable />, { player: stubPlayer() });
    expect(screen.getByTestId('book-finished-toggle')).toHaveAccessibleName('Mark as finished');
    expect(screen.queryByTestId('book-wanted-toggle')).not.toBeInTheDocument();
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
  });
});
