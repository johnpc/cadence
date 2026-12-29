import { afterEach, describe, expect, it, vi } from 'vitest';
import { setSession } from '../../../lib/sessionStore';
import {
  getBookGrabStatus,
  getBookNewReleases,
  getDiscoverBook,
  getEditions,
  getPopularNewBooks,
  getTrendingBooks,
  grabBook,
  GrabError,
  grabFailureFrom,
  searchBooks,
} from './bookDiscoverApi';

function stubFetch(json: unknown, ok = true, status = 200) {
  const f = vi.fn().mockResolvedValue({ ok, status, json: async () => json } as Response);
  vi.stubGlobal('fetch', f);
  return f;
}

const url = (f: ReturnType<typeof vi.fn>, i = 0) => (f.mock.calls[i] as [string])[0];

afterEach(() => {
  setSession(null);
  vi.restoreAllMocks();
});

describe('bookDiscoverApi', () => {
  it('refuses without a session', async () => {
    await expect(getTrendingBooks()).rejects.toThrow('Sign in');
    await expect(grabBook({ TorrentLink: 't', Title: 'x', Author: 'y' })).rejects.toThrow(
      'Sign in',
    );
  });

  it('GETs each endpoint with the auth header', async () => {
    setSession({ token: 'tok', userId: 'u' });
    const f = stubFetch({ Books: [] });
    await expect(getTrendingBooks()).resolves.toEqual({ Books: [] });
    expect(url(f)).toMatch(/\/Cadence\/Books\/Discover\/Trending$/);
    const [, init] = f.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toContain('Token="tok"');
    await getPopularNewBooks();
    expect(url(f, 1)).toMatch(/\/PopularNew$/);
    await getBookNewReleases();
    expect(url(f, 2)).toMatch(/\/NewReleases$/);
    await searchBooks(' salt & road ');
    expect(url(f, 3)).toMatch(/\/Search\?q=salt%20%26%20road$/);
    await getDiscoverBook('hc:101');
    expect(url(f, 4)).toMatch(/\/Book\/hc%3A101$/);
    await getEditions('The Salt Road', 'Mira Castellan');
    expect(url(f, 5)).toMatch(/\/Editions\?title=The\+Salt\+Road&author=Mira\+Castellan$/);
    await getEditions('Dune', null);
    expect(url(f, 6)).toMatch(/\/Editions\?title=Dune&author=$/);
    await getBookGrabStatus();
    expect(url(f, 7)).toMatch(/\/Status$/);
  });

  it('throws on a non-OK answer so LoadState can show Retry', async () => {
    setSession({ token: 'tok', userId: 'u' });
    stubFetch(null, false, 503);
    await expect(getTrendingBooks()).rejects.toThrow('503');
    await expect(getDiscoverBook('hc:1')).rejects.toThrow('503');
  });

  it('an unknown book key (404) is "not found", not a failure', async () => {
    setSession({ token: 'tok', userId: 'u' });
    stubFetch(null, false, 404);
    await expect(getDiscoverBook('hc:nope')).resolves.toBeNull();
  });

  it('POSTs a grab as JSON and returns the plugin’s answer', async () => {
    setSession({ token: 'tok', userId: 'u' });
    const f = stubFetch({ Duplicate: false, Message: 'Queued' });
    const body = { TorrentLink: 'https://mam/t/1', Title: 'The Salt Road', Author: 'Mira' };
    await expect(grabBook(body)).resolves.toEqual({ Duplicate: false, Message: 'Queued' });
    const [, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url(f)).toMatch(/\/Cadence\/Books\/Discover\/Grab$/);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual(body);
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('a refused grab throws GrabError carrying the plugin’s sentence', async () => {
    setSession({ token: 'tok', userId: 'u' });
    stubFetch(
      { Error: 'BookGrab’s MyAnonamouse session isn’t valid — refresh it', Code: 'MAM_AUTH' },
      false,
      502,
    );
    const err = await grabBook({ TorrentLink: 't', Title: 'x', Author: 'y' }).catch((e) => e);
    expect(err).toBeInstanceOf(GrabError);
    expect((err as GrabError).failure).toEqual({
      Error: 'BookGrab’s MyAnonamouse session isn’t valid — refresh it',
      Code: 'MAM_AUTH',
      Hint: null,
    });
    expect((err as Error).message).toContain('MyAnonamouse');
  });

  it('a grab reply with no readable body still yields a sentence', async () => {
    setSession({ token: 'tok', userId: 'u' });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 504,
        json: async () => {
          throw new Error('not json');
        },
      } as unknown as Response),
    );
    const err = await grabBook({ TorrentLink: 't', Title: 'x', Author: 'y' }).catch((e) => e);
    expect((err as GrabError).failure).toEqual({
      Error: 'BookGrab didn’t answer (504)',
      Code: 'UNREACHABLE',
      Hint: null,
    });
    expect(grabFailureFrom(500, { Error: 'x', Hint: 'h' })).toEqual({
      Error: 'x',
      Code: 'UNKNOWN',
      Hint: 'h',
    });
  });
});
