import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { findCachedPlaylist, usePlaylistSummary } from './usePlaylistSummary';
import type { DiscoverPlaylist } from './discoverTypes';

const hits: DiscoverPlaylist = {
  DeezerId: '42',
  Title: 'Hits',
  Picture: null,
  TrackCount: 10,
  Creator: 'Deezer',
  Following: false,
  JellyfinPlaylistId: null,
};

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

  it('prefers the playlist the card carried in router state', () => {
    const client = new QueryClient();
    const { result } = renderHook(() => usePlaylistSummary('42'), {
      wrapper: wrap(client, { playlist: hits }),
    });
    expect(result.current).toBe(hits);
  });

  it('ignores carried state for another playlist and falls back to the query cache', () => {
    const client = new QueryClient();
    client.setQueryData(['discover', 'playlists', ''], [hits]);
    const other = { ...hits, DeezerId: '1', Title: 'Other' };
    const { result } = renderHook(() => usePlaylistSummary('42'), {
      wrapper: wrap(client, { playlist: other }),
    });
    expect(result.current?.Title).toBe('Hits');
  });

  it('is null on a cold deep link', () => {
    const { result } = renderHook(() => usePlaylistSummary('42'), {
      wrapper: wrap(new QueryClient()),
    });
    expect(result.current).toBeNull();
  });
});
