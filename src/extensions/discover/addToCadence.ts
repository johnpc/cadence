/** "Add to Cadence" = request via Lidarr. Adding an ALBUM adds its whole artist;
 * when Lidarr already tracks the artist we instead ask it to look for the album
 * now. The decision is a pure function (`decideAlbumAdd`) over what Lidarr told
 * us, so the two outcomes and their toasts are unit-tested without a network;
 * `addAlbumToCadence` / `addArtistToCadence` are the thin async shells. */
import {
  getAddDefaults,
  getLibraryArtists,
  requestArtist,
  searchArtists,
  searchArtistNow,
  AlreadyAddedError,
} from '../requests/lidarrApi';
import type { LidarrArtist } from '../requests/lidarrTypes';
import { findByArtistName } from './artistNames';

export interface AlbumRef {
  Title: string;
  Artist: string;
}

/** What to do for an album, decided from Lidarr's tracked artists + search. */
export type AlbumAddPlan =
  | { kind: 'search'; artistId: number; toast: string }
  | { kind: 'request'; artist: LidarrArtist; toast: string }
  | { kind: 'unresolved'; toast: string };

/** Pure: the artist is tracked (by MusicBrainz id or name) → search for the
 * album now; else request the whole artist (top search match); no match at all
 * → unresolved. */
export function decideAlbumAdd(
  album: AlbumRef,
  tracked: LidarrArtist[],
  matches: LidarrArtist[],
): AlbumAddPlan {
  const top = matches[0];
  const byId = top ? tracked.find((t) => t.foreignArtistId === top.foreignArtistId) : undefined;
  const known = byId ?? findByArtistName(tracked, album.Artist);
  if (known?.id !== undefined) {
    return {
      kind: 'search',
      artistId: known.id,
      toast: `${known.artistName} is already tracked — looking for ${album.Title} now`,
    };
  }
  if (top) {
    return {
      kind: 'request',
      artist: top,
      toast: `Adding ${top.artistName} to Cadence — including ${album.Title}`,
    };
  }
  return { kind: 'unresolved', toast: `Couldn’t find ${album.Artist} to add` };
}

/** Carry out a plan. Resolves to the toast to show; throws on a real failure. */
export async function runAlbumAddPlan(plan: AlbumAddPlan): Promise<string> {
  if (plan.kind === 'search') {
    await searchArtistNow(plan.artistId);
  } else if (plan.kind === 'request') {
    try {
      await requestArtist(plan.artist, await getAddDefaults());
    } catch (e) {
      if (!(e instanceof AlreadyAddedError)) throw e; // already tracked — fine
    }
  } else {
    throw new Error(plan.toast);
  }
  return plan.toast;
}

/** Add an album: look the artist up in Lidarr, decide, act. Returns the toast. */
export async function addAlbumToCadence(album: AlbumRef): Promise<string> {
  const [tracked, matches] = await Promise.all([getLibraryArtists(), searchArtists(album.Artist)]);
  return runAlbumAddPlan(decideAlbumAdd(album, tracked, matches));
}

/** Add an artist by name: the top Lidarr match, whole discography. Returns the
 * toast; an artist Lidarr already has counts as added. */
export async function addArtistToCadence(name: string): Promise<string> {
  const matches = await searchArtists(name);
  const artist = matches[0];
  if (!artist) throw new Error(`Couldn’t find ${name} to add`);
  await runAlbumAddPlan({
    kind: 'request',
    artist,
    toast: `Adding ${artist.artistName} to Cadence`,
  });
  return `Adding ${artist.artistName} to Cadence`;
}

/** Ask Lidarr to look for an album whose artist it already tracks. Returns the toast. */
export async function lookForAlbumNow(album: AlbumRef): Promise<string> {
  const tracked = findByArtistName(await getLibraryArtists(), album.Artist);
  if (tracked?.id === undefined) throw new Error(`${album.Artist} isn’t tracked yet`);
  await searchArtistNow(tracked.id);
  return `Looking for ${album.Title} now`;
}
