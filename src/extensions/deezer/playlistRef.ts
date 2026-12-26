/** The playlist reference a user pastes: a Deezer playlist, or an Apple Music one
 * when the server's CadenceConfig plugin has Apple Music credentials. The plugin
 * does the authoritative parse; checking here disables Import before a doomed
 * round-trip. */
import { appleMusicImportEnabled } from '../../lib/runtimeConfig';
import { parseDeezerPlaylistId } from './deezerUrl';

const APPLE_MUSIC_PLAYLIST =
  /^(?:(?:https?:\/\/)?(?:[a-z]+\.)?music\.apple\.com\/(?:[^?#]*\/)?)?(pl\.[a-z0-9-]+)\/?(?:[?#].*)?$/i;

/** The catalog id (`pl.…`) in an Apple Music playlist link or bare id, else null. */
export function parseAppleMusicPlaylistId(raw: string): string | null {
  return raw.trim().match(APPLE_MUSIC_PLAYLIST)?.[1] ?? null;
}

/** The id to import from a pasted reference, or null when this server can't import it. */
export function parsePlaylistRef(raw: string): string | null {
  const appleMusicId = parseAppleMusicPlaylistId(raw);
  if (appleMusicId) return appleMusicImportEnabled() ? appleMusicId : null;
  return parseDeezerPlaylistId(raw);
}

/** The services this server can import from, for UI copy. */
export function importSources(): string {
  return appleMusicImportEnabled() ? 'Apple Music or Deezer' : 'Deezer';
}
