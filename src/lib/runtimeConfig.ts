/**
 * Readers for the runtime configuration (window.__CADENCE_CONFIG__) injected at
 * container startup by deploy/runtime-config.sh or merged from the CadenceConfig
 * Jellyfin plugin at sign-in. The config shape lives in runtimeConfigTypes.ts;
 * everything is optional, so every reader tolerates a missing config.js.
 */
import type { BooleanFlag } from './runtimeConfigTypes';

/** A runtime-config boolean flag — true only for an explicit `true` (guards
 * against truthy strings an injected config might carry). */
function configFlag(key: BooleanFlag): boolean {
  // Plain-module callers (the player engine's tests run in Node) have no window.
  return typeof window !== 'undefined' && window.__CADENCE_CONFIG__?.[key] === true;
}

/** A safe http(s) URL from a runtime-config field, or null when unset/invalid.
 * Rejects non-http(s) schemes (e.g. javascript:) so an injected value can't be
 * an XSS vector. */
function safeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  try {
    const url = new URL(raw.trim());
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

/** The runtime sign-up URL, or null when unset/invalid. */
export function signupUrl(): string | null {
  return safeHttpUrl(window.__CADENCE_CONFIG__?.signupUrl);
}

/** The runtime default Jellyfin server URL, or null when unset/invalid. Used as
 * the sign-in default when the user hasn't already chosen a server. Trailing
 * slashes are left for serverUrlStore to normalise. */
export function configuredServerUrl(): string | null {
  return safeHttpUrl(window.__CADENCE_CONFIG__?.serverUrl);
}

/** The configured custom Cast receiver app id, or null when unset/invalid.
 * Google Cast app ids are short alphanumeric tokens (e.g. "A1B2C3D4"); validate
 * the shape so an injected value can't smuggle anything unexpected into the
 * plugin's initialize call. */
export function castReceiverAppId(): string | null {
  const raw = window.__CADENCE_CONFIG__?.castReceiverAppId;
  if (typeof raw !== 'string') return null;
  const t = raw.trim();
  return /^[A-Za-z0-9]{4,16}$/.test(t) ? t : null;
}

/** The per-deploy default marlin-search base URL, or null when unset/invalid.
 * Only a default — the user's Settings choice (marlinStore) takes precedence. */
export function configuredMarlinUrl(): string | null {
  return safeHttpUrl(window.__CADENCE_CONFIG__?.marlinUrl);
}

/** True when the deploy enabled the same-origin `/api/search` marlin proxy
 * (token injected server-side by nginx). Absent config.js (native) → false. */
export function marlinProxyEnabled(): boolean {
  return configFlag('marlinProxy');
}

/** True when the CadenceConfig plugin's Lidarr proxy is available. Gates the
 * "request missing music" UI. */
export function lidarrProxyEnabled(): boolean {
  return configFlag('lidarrProxy');
}

/** True when the CadenceConfig plugin exposes the playlist import endpoint. Gates
 * the "Import a playlist" screen (deezerApi calls POST /Cadence/Deezer/Import). */
export function deezerImportEnabled(): boolean {
  return configFlag('deezerImport');
}

/** True when that endpoint also accepts Apple Music playlists: the server admin has
 * entered Apple Music credentials in the plugin, where they stay. */
export function appleMusicImportEnabled(): boolean {
  return configFlag('appleMusicImport');
}

/** True when the CadenceConfig plugin bridges to a Storyteller server. Gates
 * read-along (ReadAlongSheet) and the Settings "Storyteller" card. */
export function storytellerEnabled(): boolean {
  return configFlag('storyteller');
}

/** True when the CadenceConfig plugin stores per-user book ratings. Gates the
 * star controls (BookRatingBlock, the row's rating glyph, the "Your rating" sort). */
export function bookRatingsEnabled(): boolean {
  return configFlag('bookRatings');
}

/** True when the CadenceConfig plugin stores per-user audiobook bookmarks. Gates
 * the bookmark button in the player, the Bookmarks section on a book's page and
 * the note editor. */
export function bookBookmarksEnabled(): boolean {
  return configFlag('bookBookmarks');
}

/** True when the CadenceConfig plugin serves community book scores. Gates the
 * score mark on book rows/pages and the "Top rated" book sort. */
export function bookScoresEnabled(): boolean {
  return configFlag('bookScores');
}

/** True when the CadenceConfig plugin serves book discovery (Open Library
 * trending / new releases decorated with their Cadence status). Gates the books
 * half of Discover. */
export function bookDiscoverEnabled(): boolean {
  return configFlag('bookDiscover');
}

/** True when the plugin also has a BookGrab URL, so a book not on Cadence can
 * be added (an edition picked and downloaded into the Books library). */
export function bookGrabEnabled(): boolean {
  return configFlag('bookGrab');
}

/** True when the CadenceConfig plugin wants anonymous usage counts
 * (`POST /Cadence/Rum`). Gates every telemetry call (lib/rum.ts): false means
 * nothing is counted and nothing is sent. */
export function telemetryEnabled(): boolean {
  return configFlag('telemetry');
}

/** True when the CadenceConfig plugin stores per-user bookshelves. Gates the
 * Books tab's bookshelf mode (your books vs. everything on Cadence) and every
 * add-to-bookshelf control. */
export function bookShelfEnabled(): boolean {
  return configFlag('bookShelf');
}

/** True when the plugin serves the books "From the community" feed. Gates that
 * shelf on Discover books. */
export function bookCommunityEnabled(): boolean {
  return configFlag('bookCommunity');
}
