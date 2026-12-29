import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

vi.mock('../deezer/deezerApi', () => ({ importDeezerPlaylist: vi.fn() }));
const toast = vi.hoisted(() => vi.fn());
vi.mock('../../features/toast/useToast', () => ({ useToast: () => toast }));
import { importDeezerPlaylist } from '../deezer/deezerApi';
import type { DeezerImportResult } from '../deezer/deezerTypes';
import { discoverOverrides, resetDiscoverOverrides } from './discoverOverrides';
import { FOLLOWED_TOAST, useFollowPlaylist } from './useFollowPlaylist';

const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

afterEach(() => {
  vi.resetAllMocks();
  resetDiscoverOverrides();
});

describe('useFollowPlaylist', () => {
  it('imports the playlist, remembers it as followed, refreshes the library, toasts', async () => {
    vi.mocked(importDeezerPlaylist).mockResolvedValue({
      PlaylistId: 'jf-9',
      PlaylistName: 'Hits',
      AddedCount: 3,
      TotalCount: 10,
      MissingArtists: [],
    });
    const invalidate = vi.spyOn(client, 'invalidateQueries').mockResolvedValue();
    const { result } = renderHook(() => useFollowPlaylist(), { wrapper });
    await act(() => result.current.follow('42'));
    expect(importDeezerPlaylist).toHaveBeenCalledWith('42');
    expect(discoverOverrides.get().following['42']).toBe('jf-9');
    expect(toast).toHaveBeenCalledWith(FOLLOWED_TOAST);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['playlists'] });
    expect(result.current.isFollowing('42')).toBe(false);
  });

  it('is busy for that playlist while the import runs', async () => {
    let finish: (v: DeezerImportResult) => void = () => {};
    vi.mocked(importDeezerPlaylist).mockReturnValue(
      new Promise<DeezerImportResult>((r) => {
        finish = r;
      }),
    );
    const { result } = renderHook(() => useFollowPlaylist(), { wrapper });
    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = result.current.follow('42');
    });
    expect(result.current.isFollowing('42')).toBe(true);
    expect(result.current.isFollowing('7')).toBe(false);
    await act(async () => {
      finish({
        PlaylistId: 'x',
        PlaylistName: '',
        AddedCount: 0,
        TotalCount: 0,
        MissingArtists: [],
      });
      await pending;
    });
    expect(result.current.isFollowing('42')).toBe(false);
  });

  it('toasts the failure and leaves the card unfollowed', async () => {
    vi.mocked(importDeezerPlaylist).mockRejectedValue(new Error('Couldn’t read that playlist'));
    const { result } = renderHook(() => useFollowPlaylist(), { wrapper });
    await act(() => result.current.follow('42'));
    expect(toast).toHaveBeenCalledWith('Couldn’t read that playlist');
    expect(discoverOverrides.get().following).toEqual({});
    vi.mocked(importDeezerPlaylist).mockRejectedValue('odd');
    await act(() => result.current.follow('42'));
    expect(toast).toHaveBeenLastCalledWith('Couldn’t follow that playlist');
  });
});
