import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

vi.mock('./addToCadence', () => ({
  addArtistToCadence: vi.fn(),
  addAlbumToCadence: vi.fn(),
  lookForAlbumNow: vi.fn(),
}));
const toast = vi.hoisted(() => vi.fn());
vi.mock('../../features/toast/useToast', () => ({ useToast: () => toast }));
import * as actions from './addToCadence';
import { discoverOverrides, resetDiscoverOverrides } from './discoverOverrides';
import { useAddToCadence } from './useAddToCadence';

const album = { Title: 'Love Letters EP', Artist: 'Ada Vance' };

afterEach(() => {
  vi.resetAllMocks();
  resetDiscoverOverrides();
});

describe('useAddToCadence', () => {
  it('adds an artist: busy while running, toasts, flips the artist to Being added', async () => {
    let finish: (v: string) => void = () => {};
    vi.mocked(actions.addArtistToCadence).mockReturnValue(
      new Promise<string>((r) => {
        finish = r;
      }),
    );
    const { result } = renderHook(() => useAddToCadence());
    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = result.current.addArtist('Ada Vance');
    });
    expect(result.current.busy('ada vance')).toBe(true);
    await act(async () => {
      finish('Adding Ada Vance to Cadence');
      await pending;
    });
    expect(toast).toHaveBeenCalledWith('Adding Ada Vance to Cadence');
    expect(result.current.busy('Ada Vance')).toBe(false);
    expect(discoverOverrides.get().adding['ada vance']).toBe(true);
  });

  it('adds an album through its artist', async () => {
    vi.mocked(actions.addAlbumToCadence).mockResolvedValue('Adding Ada Vance — including it');
    const { result } = renderHook(() => useAddToCadence());
    await act(() => result.current.addAlbum(album));
    expect(actions.addAlbumToCadence).toHaveBeenCalledWith(album);
    expect(discoverOverrides.get().adding['ada vance']).toBe(true);
  });

  it('"look for it now" toasts without flipping (the artist is already tracked)', async () => {
    vi.mocked(actions.lookForAlbumNow).mockResolvedValue('Looking for Love Letters EP now');
    const { result } = renderHook(() => useAddToCadence());
    await act(() => result.current.lookForAlbum(album));
    expect(toast).toHaveBeenCalledWith('Looking for Love Letters EP now');
    expect(discoverOverrides.get().adding).toEqual({});
  });

  it('a failure toasts the reason and leaves the card as it was', async () => {
    vi.mocked(actions.addArtistToCadence).mockRejectedValue(new Error('Couldn’t find Nobody'));
    const { result } = renderHook(() => useAddToCadence());
    await act(() => result.current.addArtist('Nobody'));
    expect(toast).toHaveBeenCalledWith('Couldn’t find Nobody');
    expect(discoverOverrides.get().adding).toEqual({});
    vi.mocked(actions.addArtistToCadence).mockRejectedValue('weird');
    await act(() => result.current.addArtist('Nobody'));
    expect(toast).toHaveBeenLastCalledWith('Couldn’t add Nobody to Cadence');
  });
});
