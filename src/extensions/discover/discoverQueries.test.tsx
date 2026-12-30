import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

vi.mock('./discoverApi', () => ({
  fetchDiscoverPlaylist: vi.fn(),
  getTrending: vi.fn(),
  getNewReleases: vi.fn(),
  getDiscoverPlaylists: vi.fn(),
  getPlaylistCoverage: vi.fn(),
}));
vi.mock('./discoverSearch', () => ({ searchDiscoverArtists: vi.fn() }));
const flags = vi.hoisted(() => ({ requests: true }));
vi.mock('../flags', () => ({
  isExtensionEnabled: (id: string) => (id === 'requests' ? flags.requests : false),
}));
import * as api from './discoverApi';
import { searchDiscoverArtists } from './discoverSearch';
import {
  isSearchable,
  useDiscoverArtistSearch,
  useDiscoverPlaylist,
  useDiscoverPlaylists,
  useNewReleases,
  usePlaylistCoverage,
  useSettledQuery,
  useTrending,
} from './discoverQueries';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

afterEach(() => {
  vi.resetAllMocks();
  flags.requests = true;
});

describe('discoverQueries', () => {
  it('isSearchable needs more than one character', () => {
    expect(isSearchable(' a ')).toBe(false);
    expect(isSearchable('ab')).toBe(true);
  });

  it('useTrending / useNewReleases fetch their endpoints', async () => {
    vi.mocked(api.getTrending).mockResolvedValue({ Artists: [], Albums: [] });
    vi.mocked(api.getNewReleases).mockResolvedValue({ Albums: [], FollowedArtists: 1 });
    const t = renderHook(() => useTrending(), { wrapper });
    const n = renderHook(() => useNewReleases(), { wrapper });
    await waitFor(() => expect(t.result.current.data).toEqual({ Artists: [], Albums: [] }));
    await waitFor(() => expect(n.result.current.data?.FollowedArtists).toBe(1));
  });

  it('useDiscoverPlaylist fetches one playlist by id only when enabled', async () => {
    vi.mocked(api.fetchDiscoverPlaylist).mockResolvedValue(null);
    renderHook(() => useDiscoverPlaylist('4321', false), { wrapper });
    renderHook(() => useDiscoverPlaylist('', true), { wrapper });
    expect(api.fetchDiscoverPlaylist).not.toHaveBeenCalled();
    const on = renderHook(() => useDiscoverPlaylist('4321', true), { wrapper });
    await waitFor(() => expect(on.result.current.isSuccess).toBe(true));
    expect(on.result.current.data).toBeNull();
    expect(api.fetchDiscoverPlaylist).toHaveBeenCalledWith('4321');
  });

  it('useDiscoverPlaylists passes the query and honours enabled', async () => {
    vi.mocked(api.getDiscoverPlaylists).mockResolvedValue([]);
    const on = renderHook(() => useDiscoverPlaylists('chill'), { wrapper });
    await waitFor(() => expect(on.result.current.data).toEqual([]));
    expect(api.getDiscoverPlaylists).toHaveBeenCalledWith('chill');
    renderHook(() => useDiscoverPlaylists('x', false), { wrapper });
    expect(api.getDiscoverPlaylists).toHaveBeenCalledTimes(1);
  });

  it('usePlaylistCoverage only fetches when enabled with an id', async () => {
    vi.mocked(api.getPlaylistCoverage).mockResolvedValue({
      DeezerId: '1',
      Total: 1,
      OnCadence: 1,
      MissingArtists: [],
      Tracks: [],
    });
    renderHook(() => usePlaylistCoverage('1', false), { wrapper });
    renderHook(() => usePlaylistCoverage('', true), { wrapper });
    expect(api.getPlaylistCoverage).not.toHaveBeenCalled();
    const { result } = renderHook(() => usePlaylistCoverage('1', true), { wrapper });
    await waitFor(() => expect(result.current.data?.Total).toBe(1));
  });

  it('useDiscoverArtistSearch searches only with a real query and the Lidarr proxy on', async () => {
    vi.mocked(searchDiscoverArtists).mockResolvedValue([]);
    renderHook(() => useDiscoverArtistSearch('a'), { wrapper });
    flags.requests = false;
    renderHook(() => useDiscoverArtistSearch('abba'), { wrapper });
    expect(searchDiscoverArtists).not.toHaveBeenCalled();
    flags.requests = true;
    const { result } = renderHook(() => useDiscoverArtistSearch(' abba '), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual([]));
    expect(searchDiscoverArtists).toHaveBeenCalledWith('abba');
  });

  it('useSettledQuery debounces and trims', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ q }) => useSettledQuery(q), {
      initialProps: { q: '' },
    });
    rerender({ q: ' bey ' });
    expect(result.current).toBe('');
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(result.current).toBe('bey');
    vi.useRealTimers();
  });
});
