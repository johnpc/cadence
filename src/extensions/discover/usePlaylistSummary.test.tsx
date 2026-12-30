import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { findCachedPlaylist, usePlaylistSummary } from './usePlaylistSummary';
import type { DiscoverPlaylist } from './discoverTypes';

vi.mock('./discoverApi', () => ({ fetchDiscoverPlaylist: vi.fn() }));
import { fetchDiscoverPlaylist } from './discoverApi';

const hits: DiscoverPlaylist = {
  DeezerId: '42',
  Title: 'Hits',
  Picture: null,
  TrackCount: 10,
  Creator: 'Deezer',
  Following: false,
  JellyfinPlaylistId: null,
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('usePlaylistSummary', () => {
  it('findCachedPlaylist scans every cached list', () => {
    const lists: Array<[unknown, DiscoverPlaylist[] | undefined]> = [
      [['a'], undefined],
      [['b'], [{ ...hits, DeezerId: '1' }]],
      [['c'], [hits]],
    ];
    expect(findCachedPlaylist(lists, '42')).toBe(hits);
    expect(findCachedPlaylist(lists, '7')).toBeNull();
  });

  function wrap(client: QueryClient, state?: { playlist: DiscoverPlaylist }) {
    return ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[{ pathname: '/discover/playlist/42', state }]}>
          {children}
        </MemoryRouter>
      </QueryClientProvider>
    );
  }
  const fresh = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

  it('prefers the playlist the card carried in router state — no request', () => {
    const { result } = renderHook(() => usePlaylistSummary('42'), {
      wrapper: wrap(fresh(), { playlist: hits }),
    });
    expect(result.current).toEqual({ playlist: hits, notFound: false });
    expect(fetchDiscoverPlaylist).not.toHaveBeenCalled();
  });

  it('ignores carried state for another playlist and falls back to the query cache — no request', () => {
    const client = fresh();
    client.setQueryData(['discover', 'playlists', ''], [hits]);
    const other = { ...hits, DeezerId: '1', Title: 'Other' };
    const { result } = renderHook(() => usePlaylistSummary('42'), {
      wrapper: wrap(client, { playlist: other }),
    });
    expect(result.current.playlist?.Title).toBe('Hits');
    expect(fetchDiscoverPlaylist).not.toHaveBeenCalled();
  });

  it('a cold deep link fetches the playlist by id and uses title, cover, creator and following', async () => {
    const fetched: DiscoverPlaylist = {
      ...hits,
      Title: 'Rooftop Sessions',
      Picture: 'http://img/r.jpg',
      Creator: 'Deezer Editors',
      Following: true,
      JellyfinPlaylistId: 'jf-roof',
    };
    vi.mocked(fetchDiscoverPlaylist).mockResolvedValue(fetched);
    const { result } = renderHook(() => usePlaylistSummary('42'), { wrapper: wrap(fresh()) });
    expect(result.current).toEqual({ playlist: null, notFound: false });
    await waitFor(() => expect(result.current.playlist).toEqual(fetched));
    expect(result.current.notFound).toBe(false);
    expect(fetchDiscoverPlaylist).toHaveBeenCalledWith('42');
    expect(fetchDiscoverPlaylist).toHaveBeenCalledTimes(1);
  });

  it('reports not found when the server has no such playlist', async () => {
    vi.mocked(fetchDiscoverPlaylist).mockResolvedValue(null);
    const { result } = renderHook(() => usePlaylistSummary('42'), { wrapper: wrap(fresh()) });
    await waitFor(() => expect(result.current.notFound).toBe(true));
    expect(result.current.playlist).toBeNull();
  });

  it('a failed fetch is neither found nor not-found (coverage still drives the page)', async () => {
    vi.mocked(fetchDiscoverPlaylist).mockRejectedValue(new Error('503'));
    const { result } = renderHook(() => usePlaylistSummary('42'), { wrapper: wrap(fresh()) });
    await waitFor(() => expect(fetchDiscoverPlaylist).toHaveBeenCalled());
    expect(result.current).toEqual({ playlist: null, notFound: false });
  });
});
