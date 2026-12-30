import { afterEach, describe, expect, it, vi } from 'vitest';
import { setSession } from '../../lib/sessionStore';
import {
  fetchDiscoverPlaylist,
  getDiscoverPlaylists,
  getNewReleases,
  getPlaylistCoverage,
  getTrending,
} from './discoverApi';

function stubFetch(json: unknown, ok = true, status = 200) {
  const f = vi.fn().mockResolvedValue({ ok, status, json: async () => json } as Response);
  vi.stubGlobal('fetch', f);
  return f;
}

afterEach(() => {
  setSession(null);
  vi.restoreAllMocks();
});

describe('discoverApi', () => {
  it('refuses without a session', async () => {
    await expect(getTrending()).rejects.toThrow('Sign in');
  });

  it('GETs Trending and NewReleases with the auth header', async () => {
    setSession({ token: 'tok', userId: 'u' });
    const f = stubFetch({ Artists: [], Albums: [] });
    await expect(getTrending()).resolves.toEqual({ Artists: [], Albums: [] });
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/Cadence\/Discover\/Trending$/);
    expect((init.headers as Record<string, string>).Authorization).toContain('Token="tok"');
    stubFetch({ Albums: [], FollowedArtists: 3 });
    await expect(getNewReleases()).resolves.toEqual({ Albums: [], FollowedArtists: 3 });
  });

  it('unwraps the playlist list and encodes the query', async () => {
    setSession({ token: 'tok', userId: 'u' });
    const f = stubFetch({ Items: [{ DeezerId: '1' }] });
    await expect(getDiscoverPlaylists()).resolves.toEqual([{ DeezerId: '1' }]);
    expect(f.mock.calls[0][0]).toMatch(/\/Cadence\/Discover\/Playlists$/);
    await getDiscoverPlaylists(' late night & chill ');
    expect(f.mock.calls[1][0]).toMatch(/\/Playlists\?q=late%20night%20%26%20chill$/);
  });

  it('fetches one playlist by id, and a 404 is null (no such public playlist)', async () => {
    setSession({ token: 'tok', userId: 'u' });
    const f = stubFetch({ DeezerId: '4321', Title: 'Rooftop Sessions' });
    await expect(fetchDiscoverPlaylist('4321')).resolves.toMatchObject({
      Title: 'Rooftop Sessions',
    });
    expect(f.mock.calls[0][0]).toMatch(/\/Cadence\/Discover\/Playlists\/4321$/);
    stubFetch(null, false, 404);
    await expect(fetchDiscoverPlaylist('4321')).resolves.toBeNull();
    stubFetch(null, false, 503);
    await expect(fetchDiscoverPlaylist('4321')).rejects.toThrow('503');
  });

  it('fetchDiscoverPlaylist refuses without a session', async () => {
    await expect(fetchDiscoverPlaylist('1')).rejects.toThrow('Sign in');
  });

  it('fetches a playlist’s coverage by id', async () => {
    setSession({ token: 'tok', userId: 'u' });
    const f = stubFetch({ DeezerId: '9', Total: 2, OnCadence: 1, MissingArtists: [], Tracks: [] });
    await expect(getPlaylistCoverage('9')).resolves.toMatchObject({ Total: 2 });
    expect(f.mock.calls[0][0]).toMatch(/\/Playlists\/9\/Coverage$/);
  });

  it('throws on a non-OK answer so LoadState can show Retry', async () => {
    setSession({ token: 'tok', userId: 'u' });
    stubFetch(null, false, 503);
    await expect(getTrending()).rejects.toThrow('503');
  });
});
