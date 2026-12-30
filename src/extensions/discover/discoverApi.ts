/** Client for the CadenceConfig plugin's `/Cadence/Discover/*` endpoints: what's
 * trending on Deezer, new releases from the artists you like, playlists to
 * follow and a playlist's coverage against Cadence. Runs against Jellyfin itself
 * with the user's auth header (pattern: deezerSubscriptionApi). The plugin never
 * 5xxs on a Deezer hiccup (it returns empty sections), so a thrown error here
 * means the server itself was unreachable — LoadState shows it with a Retry. */
import { apiUrl, authHeaders } from '../../lib/jellyfinConfig';
import { getSession } from '../../lib/sessionStore';
import type {
  DiscoverPlaylist,
  NewReleasesResponse,
  PlaylistCoverage,
  TrendingResponse,
} from './discoverTypes';

const BASE = '/Cadence/Discover';

async function discoverGet<T>(path: string): Promise<T> {
  const session = getSession();
  if (!session) throw new Error('Sign in to discover music.');
  const res = await fetch(apiUrl(`${BASE}${path}`), { headers: authHeaders(session.token) });
  if (!res.ok) throw new Error(`discover ${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

/** Like discoverGet, but a 404 is an answer ("Deezer has no such thing"), not a failure. */
async function discoverFind<T>(path: string): Promise<T | null> {
  const session = getSession();
  if (!session) throw new Error('Sign in to discover music.');
  const res = await fetch(apiUrl(`${BASE}${path}`), { headers: authHeaders(session.token) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`discover ${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

/** Trending artists + albums on Deezer, each decorated with its availability. */
export function getTrending(): Promise<TrendingResponse> {
  return discoverGet<TrendingResponse>('/Trending');
}

/** Recent releases (last 90 days) from the caller's favourite artists. */
export function getNewReleases(): Promise<NewReleasesResponse> {
  return discoverGet<NewReleasesResponse>('/NewReleases');
}

/** Playlists to follow: Deezer's charts when `q` is empty, else a search. */
export async function getDiscoverPlaylists(q = ''): Promise<DiscoverPlaylist[]> {
  const query = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
  const res = await discoverGet<{ Items: DiscoverPlaylist[] }>(`/Playlists${query}`);
  return res.Items;
}

/** One Deezer playlist by id, in the same shape as the list items — what a cold
 * deep link needs for its title and cover. Null when Deezer has no such public
 * playlist (the plugin answers 404). */
export function fetchDiscoverPlaylist(deezerId: string): Promise<DiscoverPlaylist | null> {
  return discoverFind<DiscoverPlaylist>(`/Playlists/${encodeURIComponent(deezerId)}`);
}

/** How much of a Deezer playlist is on Cadence, track by track. */
export function getPlaylistCoverage(deezerId: string): Promise<PlaylistCoverage> {
  return discoverGet<PlaylistCoverage>(`/Playlists/${encodeURIComponent(deezerId)}/Coverage`);
}
