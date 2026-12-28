import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useLocation } from 'react-router-dom';

vi.mock('./useAudiobookLibrary', () => ({ useAudiobookLibrary: vi.fn() }));
vi.mock('./bookSeriesApi', () => ({ useSeriesResolver: vi.fn() }));

import { useAudiobookLibrary } from './useAudiobookLibrary';
import { useSeriesResolver } from './bookSeriesApi';
import { NextInSeries } from './NextInSeries';
import { renderWithProviders, stubPlayer } from '../../test/renderWithProviders';
import { groupBooks, type Book } from './groupBooks';
import { resolveSeries } from './seriesIndex';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const item = (id: string, title: string, over: Partial<JellyfinItem> = {}): JellyfinItem =>
  ({
    Id: id,
    Name: title,
    Type: 'AudioBook',
    Album: title,
    AlbumArtist: 'Author',
    ...over,
  }) as JellyfinItem;
const library = [
  item('e1', 'Leviathan Wakes (The Expanse, Book 1)'),
  item('e2', 'Caliban’s War (The Expanse, Book 2)'),
  item('e4', 'Cibola Burn (The Expanse, Book 4)'),
  item('d', 'Dune'),
];
const bookOf = (id: string): Book => groupBooks(library).find((b) => b.id === id) as Book;

function LocationSink() {
  return <span data-testid="loc">{useLocation().pathname}</span>;
}

const setup = () => {
  vi.mocked(useAudiobookLibrary).mockReturnValue({
    books: library,
    highlights: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  });
  vi.mocked(useSeriesResolver).mockReturnValue((b) => resolveSeries(b, null));
};

describe('NextInSeries', () => {
  it('shows the next library volume as a row, skipping a gap', async () => {
    setup();
    renderWithProviders(
      <>
        <NextInSeries book={bookOf('e2')} />
        <LocationSink />
      </>,
      { player: stubPlayer() },
    );
    const section = screen.getByTestId('next-in-series');
    expect(within(section).getByRole('heading', { level: 2 })).toHaveTextContent('Next in series');
    const row = within(section).getByTestId('book-row');
    expect(row).toHaveTextContent('Cibola Burn');
    expect(row).not.toHaveTextContent('(The Expanse');
    expect(within(row).getByTestId('book-position')).toHaveTextContent('#4');
    await userEvent.click(within(row).getByTestId('book-row-open'));
    expect(screen.getByTestId('loc')).toHaveTextContent('/audiobook/e4');
  });

  it('points back to the previous volume only for an unstarted book', async () => {
    setup();
    renderWithProviders(
      <>
        <NextInSeries book={bookOf('e2')} />
        <LocationSink />
      </>,
      { player: stubPlayer() },
    );
    const prev = screen.getByTestId('previous-in-series');
    expect(prev).toHaveTextContent('Previous in series: Leviathan Wakes');
    await userEvent.click(within(prev).getByRole('button'));
    expect(screen.getByTestId('loc')).toHaveTextContent('/audiobook/e1');
  });

  it('hides the previous pointer once the book has been started', () => {
    setup();
    const started = { ...bookOf('e2') };
    started.parts = [{ ...started.parts[0], UserData: { PlaybackPositionTicks: 600_000_000 } }];
    renderWithProviders(<NextInSeries book={started} />, { player: stubPlayer() });
    expect(screen.queryByTestId('previous-in-series')).not.toBeInTheDocument();
    expect(screen.getByTestId('next-in-series')).toBeInTheDocument();
  });

  it('renders nothing for the last volume with nothing before it unstarted, or a standalone', () => {
    setup();
    renderWithProviders(<NextInSeries book={bookOf('d')} />, { player: stubPlayer() });
    expect(screen.queryByTestId('next-in-series')).not.toBeInTheDocument();
  });
});
