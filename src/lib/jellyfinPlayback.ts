/**
 * Playback progress reporting to Jellyfin (Sessions/Playing endpoints). This is
 * what makes tracks count as "played" — driving play counts, Recently Played,
 * and cross-client Now Playing. Fire-and-forget: reporting must never disrupt
 * actual playback, so failures are swallowed.
 */
import { request } from './jellyfinFetch';
import { apiUrl, authHeaders } from './jellyfinConfig';
import { getSession } from './sessionStore';

const SECONDS_TO_TICKS = 10_000_000;

/** Resolves true when the server took the report, false when it did not (the
 * server was unreachable, or it refused). Never rejects. */
async function report(
  path: string,
  itemId: string,
  positionSeconds: number,
  extra: Record<string, boolean> = {},
): Promise<boolean> {
  const body = {
    ItemId: itemId,
    PositionTicks: Math.max(0, Math.round(positionSeconds * SECONDS_TO_TICKS)),
    ...extra,
  };
  try {
    await request(path, { method: 'POST', body });
    return true;
  } catch {
    // Reporting is best-effort; never let it break playback. A Start that did
    // not land is kept by the play outbox and recorded once the server is back.
    return false;
  }
}

/** Tell Jellyfin a track has started playing. */
export function reportPlaybackStart(itemId: string): Promise<boolean> {
  return report('/Sessions/Playing', itemId, 0);
}

/**
 * Report the current position (call periodically while a track is loaded).
 * `isPaused` tells the server whether sound is actually advancing: a session
 * left paused (or stalled) for a day is otherwise counted as a day of
 * listening — Jellyfin's dashboard showed it "playing" and Jellystat booked
 * 24 h against a 3-minute song. Other clients (jellyfin-web) send this flag
 * on every report; so does Cadence now.
 */
export function reportPlaybackProgress(
  itemId: string,
  positionSeconds: number,
  isPaused = false,
): Promise<boolean> {
  return report('/Sessions/Playing/Progress', itemId, positionSeconds, { IsPaused: isPaused });
}

/** Tell Jellyfin a track has stopped (marks it played if near the end). */
export function reportPlaybackStopped(itemId: string, positionSeconds: number): Promise<boolean> {
  return report('/Sessions/Playing/Stopped', itemId, positionSeconds);
}

/**
 * Persist the resume position DIRECTLY on the item's per-user data. The
 * `/Sessions/Playing/*` endpoints only save a position inside a real
 * stream-authorized play session — for audiobooks that dropped the position
 * silently (verified live: Sessions/Progress returned 204 but saved 0, while
 * this UserData write persists), so "resume where you left off" never worked.
 * Best-effort; needs the current user id from the session store. Resolves true
 * when the position reached the server.
 */
export async function savePlaybackPosition(
  itemId: string,
  positionSeconds: number,
): Promise<boolean> {
  const userId = getSession()?.userId;
  if (!userId) return false;
  try {
    await request(`/Users/${userId}/Items/${itemId}/UserData`, {
      method: 'POST',
      body: { PlaybackPositionTicks: Math.max(0, Math.round(positionSeconds * SECONDS_TO_TICKS)) },
    });
    return true;
  } catch {
    // Best-effort; never disrupt playback.
    return false;
  }
}

/**
 * Save the resume position as the page is going away (pagehide / app killed).
 * A plain fetch is cancelled by the unload; `keepalive` lets the browser finish
 * it after the page is gone. (sendBeacon can't carry the JSON content type
 * cross-origin, so it was silently refused.) Returns false when it could not
 * even be queued.
 */
export function beaconPlaybackPosition(itemId: string, positionSeconds: number): boolean {
  const session = getSession();
  if (!session?.userId || !session.token || typeof fetch !== 'function') return false;
  const url = apiUrl(`/UserItems/${itemId}/UserData?userId=${encodeURIComponent(session.userId)}`);
  const body = JSON.stringify({
    PlaybackPositionTicks: Math.max(0, Math.round(positionSeconds * SECONDS_TO_TICKS)),
  });
  void fetch(url, {
    method: 'POST',
    keepalive: true,
    headers: { ...authHeaders(session.token), 'Content-Type': 'application/json' },
    body,
  }).catch(() => undefined);
  return true;
}
