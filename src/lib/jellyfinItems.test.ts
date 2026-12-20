import { favoriteWrittenFor } from './favoriteGuard';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  addFavorite,
  getFavoriteAlbums,
  getFavoriteSongs,
  getInstantMix,
  getItem,
  getItemsByIds,
  getItemTracks,
  removeFavorite,
} from './jellyfinItems';
import { setSession } from './sessionStore';

function stubItems(items: unknown[]) {
  const f = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    text: async () => JSON.stringify({ Items: items, TotalRecordCount: items.length }),
  } as Response);
  vi.stubGlobal('fetch', f);
  return f;
}

describe('jellyfinItems', () => {
  afterEach(() => {
    setSession(null);
    vi.restoreAllMocks();
  });

  it('getItem fetches a single item by id for the user', async () => {
    setSession({ token: 't', userId: 'uid' });
    const f = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ Id: 'al', Name: 'Album', Type: 'MusicAlbum' }),
    } as Response);
    vi.stubGlobal('fetch', f);
    const item = await getItem('al');
    expect(item.Name).toBe('Album');
    expect(f.mock.calls[0][0]).toContain('/Users/uid/Items/al');
  });

  it('getItemTracks falls back to ParentId when AlbumIds returns nothing (multi-disc folders)', async () => {
    setSession({ token: 't', userId: 'uid' });
    const f = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ Items: [], TotalRecordCount: 0 }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            Items: [{ Id: 'd2t1', Name: 'B', IndexNumber: 1 }],
            TotalRecordCount: 1,
          }),
      } as Response);
    vi.stubGlobal('fetch', f);
    const items = await getItemTracks('album1');
    expect(items.map((t) => t.Id)).toEqual(['d2t1']);
    expect(String(f.mock.calls[0][0])).toContain('AlbumIds=album1');
    expect(String(f.mock.calls[1][0])).toContain('ParentId=album1');
  });

  it('getItemTracks requests an album’s tracks by AlbumIds, in order', async () => {
    setSession({ token: 't', userId: 'uid' });
    const f = stubItems([{ Id: 'a', Name: 'x', Type: 'Audio' }]);
    const items = await getItemTracks('album1');
    expect(items).toHaveLength(1);
    const [url] = f.mock.calls[0];
    expect(url).toContain('AlbumIds=album1');
    expect(url).toContain('IncludeItemTypes=Audio');
  });

  it('getInstantMix requests a radio seeded from an item', async () => {
    setSession({ token: 't', userId: 'uid' });
    const f = stubItems([{ Id: 'r', Name: 'x', Type: 'Audio' }]);
    const items = await getInstantMix('seed1', 20);
    expect(items).toHaveLength(1);
    const [url] = f.mock.calls[0];
    expect(url).toContain('/Items/seed1/InstantMix');
    expect(url).toContain('Limit=20');
  });

  it('getItemsByIds hydrates ids and preserves the requested order', async () => {
    setSession({ token: 't', userId: 'uid' });
    // Server returns them out of order; helper must restore the id order.
    const f = stubItems([
      { Id: 'b', Name: 'B', Type: 'MusicAlbum' },
      { Id: 'a', Name: 'A', Type: 'MusicAlbum' },
    ]);
    const items = await getItemsByIds(['a', 'b']);
    expect(items.map((i) => i.Id)).toEqual(['a', 'b']);
    const [url] = f.mock.calls[0];
    expect(url).toContain('Ids=a%2Cb');
  });

  it('getItemsByIds skips the request for an empty id list', async () => {
    setSession({ token: 't', userId: 'uid' });
    const f = stubItems([]);
    const items = await getItemsByIds([]);
    expect(items).toEqual([]);
    expect(f).not.toHaveBeenCalled();
  });

  it('getItemsByIds drops ids the server did not return', async () => {
    setSession({ token: 't', userId: 'uid' });
    stubItems([{ Id: 'a', Name: 'A', Type: 'MusicAlbum' }]);
    const items = await getItemsByIds(['a', 'missing']);
    expect(items.map((i) => i.Id)).toEqual(['a']);
  });

  it('getFavoriteSongs requests liked audio, newest first', async () => {
    setSession({ token: 't', userId: 'uid' });
    const f = stubItems([{ Id: 'a', Name: 'x', Type: 'Audio' }]);
    await getFavoriteSongs();
    const [url] = f.mock.calls[0];
    expect(url).toContain('Filters=IsFavorite');
    expect(url).toContain('IncludeItemTypes=Audio');
  });

  it('getFavoriteAlbums requests saved albums, newest first', async () => {
    setSession({ token: 't', userId: 'uid' });
    const f = stubItems([{ Id: 'al', Name: 'x', Type: 'MusicAlbum' }]);
    await getFavoriteAlbums();
    const [url] = f.mock.calls[0];
    expect(url).toContain('Filters=IsFavorite');
    expect(url).toContain('IncludeItemTypes=MusicAlbum');
  });

  it('addFavorite POSTs to the user favorite endpoint', async () => {
    setSession({ token: 't', userId: 'uid' });
    const f = vi
      .fn()
      .mockResolvedValue({ ok: true, status: 200, text: async () => '' } as Response);
    vi.stubGlobal('fetch', f);
    await addFavorite('song1');
    const [url, init] = f.mock.calls[0];
    expect(url).toContain('/UserFavoriteItems/song1?userId=uid');
    expect(init.method).toBe('POST');
    expect(favoriteWrittenFor('song1')).toBe(true); // re-asserted after play reports
  });

  it('removeFavorite DELETEs from the user favorite endpoint', async () => {
    setSession({ token: 't', userId: 'uid' });
    const f = vi
      .fn()
      .mockResolvedValue({ ok: true, status: 200, text: async () => '' } as Response);
    vi.stubGlobal('fetch', f);
    await removeFavorite('song1');
    const [url, init] = f.mock.calls[0];
    expect(url).toContain('/UserFavoriteItems/song1?userId=uid');
    expect(init.method).toBe('DELETE');
    expect(favoriteWrittenFor('song1')).toBe(false);
  });
});
