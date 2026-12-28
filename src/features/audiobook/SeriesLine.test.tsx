import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useLocation } from 'react-router-dom';

vi.mock('./bookSeriesApi', () => ({ useBookSeries: vi.fn() }));
import { useBookSeries } from './bookSeriesApi';
import { SeriesLine } from './SeriesLine';
import { seriesPath } from './seriesRoute';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const book: Book = {
  id: 'b',
  title: 'Cibola Burn',
  book: { Id: 'b', Name: 'Cibola Burn', Type: 'AudioBook' } as JellyfinItem,
  parts: [],
};

function LocationSink() {
  const l = useLocation();
  return <span data-testid="loc">{l.pathname + l.search}</span>;
}

describe('SeriesLine', () => {
  it('renders nothing for a book in no series', () => {
    vi.mocked(useBookSeries).mockReturnValue(null);
    renderWithProviders(<SeriesLine book={book} />);
    expect(screen.queryByTestId('book-series-line')).not.toBeInTheDocument();
  });

  it('says where the book sits and opens the series view there', async () => {
    vi.mocked(useBookSeries).mockReturnValue({
      name: 'The Expanse',
      position: 4,
      title: 'Cibola Burn',
    });
    renderWithProviders(
      <>
        <SeriesLine book={book} />
        <LocationSink />
      </>,
    );
    const line = screen.getByTestId('book-series-line');
    expect(line).toHaveTextContent('Book 4 of The Expanse');
    await userEvent.click(line);
    expect(screen.getByTestId('loc')).toHaveTextContent(seriesPath('The Expanse'));
    expect(seriesPath('The Expanse')).toBe('/audiobooks?series=The%20Expanse');
  });

  it('says "Part of" when the position is unknown', () => {
    vi.mocked(useBookSeries).mockReturnValue({ name: 'Discworld', position: null, title: 'Mort' });
    renderWithProviders(<SeriesLine book={book} />);
    expect(screen.getByTestId('book-series-line')).toHaveTextContent('Part of Discworld');
  });
});
