/** Client for the playlist import endpoint served by the CadenceConfig Jellyfin
 * plugin (POST /Cadence/Deezer/Import, which takes Apple Music ids too). It runs
 * against Jellyfin itself, so the Emby auth header rides along; any Apple Music
 * key stays in the plugin. The import is a heavy server operation — page the
 * playlist, then match every track against a 20k+ item library — so it uses its
 * OWN long timeout rather than jellyfinFetch's short interactive bound. */
import { apiUrl, authHeaders } from '../../lib/jellyfinConfig';
import { getSession } from '../../lib/sessionStore';
import { importSources, parsePlaylistRef } from './playlistRef';
import type { DeezerImportResult } from './deezerTypes';

/** Import can page a large playlist and scan the whole library server-side —
 * allow generous headroom before giving up (well beyond interactive requests). */
const IMPORT_TIMEOUT_MS = 120_000;

/** Import a public playlist into a new Jellyfin playlist for the signed-in
 * user. Throws on an unreadable playlist (private/not-found/bad URL → 400) or any
 * non-2xx, so the hook can surface a clear message. */
export async function importDeezerPlaylist(raw: string): Promise<DeezerImportResult> {
  const id = parsePlaylistRef(raw);
  if (!id) throw new Error(`That doesn’t look like a playlist link from ${importSources()}.`);
  const session = getSession();
  if (!session) throw new Error('Sign in to import a playlist.');

  const path = `/Cadence/Deezer/Import?userId=${encodeURIComponent(session.userId)}&url=${encodeURIComponent(id)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), IMPORT_TIMEOUT_MS);
  try {
    const res = await fetch(apiUrl(path), {
      method: 'POST',
      headers: {
        ...authHeaders(session.token),
      },
      signal: controller.signal,
    });
    if (res.status === 400) {
      throw new Error('Couldn’t read that playlist — make sure it’s public.');
    }
    if (!res.ok) throw new Error(`Import failed (${res.status}).`);
    return (await res.json()) as DeezerImportResult;
  } finally {
    clearTimeout(timer);
  }
}
