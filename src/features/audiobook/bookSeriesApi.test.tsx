import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const request = vi.fn();
vi.mock('./bookScoresApi', () => ({ getBookScores: () => request('/Cadence/Books/Scores') }));
vi.mock('../../lib/runtimeConfig', () => ({ bookScoresEnabled: vi.fn() }));
vi.mock('../../lib/pluginConfigHydration', () => ({ usePluginConfigHydrated: () => true }));

import { bookScoresEnabled } from '../../lib/runtimeConfig';
import { useBookSeries, useSeriesResolver } from './bookSeriesApi';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const mk = (id: string, title: string, partIds = [id]): Book => ({
  id,
  title,
  book: { Id: id, Name: title, Type: 'AudioBook' } as JellyfinItem,
  parts: partIds.map((p) => ({ Id: p, Name: title, Type: 'AudioBook' }) as JellyfinItem),
});

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

afterEach(() => {
  vi.resetAllMocks();
});

describe('useBookSeries', () => {
  it('never asks a server without the plugin, and still reads the title', () => {
    vi.mocked(bookScoresEnabled).mockReturnValue(false);
    const { result } = renderHook(() => useBookSeries(mk('a', 'Pines (Wayward Pines, Book 1)')), {
      wrapper,
    });
    expect(request).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ name: 'Wayward Pines', position: 1, title: 'Pines' });
  });

  it('uses the server’s series when it has one, found by the first or any part', async () => {
    vi.mocked(bookScoresEnabled).mockReturnValue(true);
    request.mockResolvedValue({
      Scores: [
        { ItemId: 'p2', Rating: 4.3, SeriesName: 'Dune Chronicles', SeriesPosition: 2 },
        { ItemId: 'x', Rating: 3.9 }, // a scored book with no series
      ],
    });
    const { result } = renderHook(
      () => {
        const seriesOf = useSeriesResolver();
        return {
          byPart: seriesOf(mk('p1', 'Dune Messiah', ['p1', 'p2'])),
          noSeries: seriesOf(mk('x', 'Beloved')),
          unknown: seriesOf(mk('q', 'Quiet Harbour')),
        };
      },
      { wrapper },
    );
    await waitFor(() => expect(result.current.byPart).not.toBeNull());
    expect(request).toHaveBeenCalledWith('/Cadence/Books/Scores');
    expect(result.current.byPart).toEqual({
      name: 'Dune Chronicles',
      position: 2,
      title: 'Dune Messiah',
    });
    expect(result.current.noSeries).toBeNull();
    expect(result.current.unknown).toBeNull();
  });
});
