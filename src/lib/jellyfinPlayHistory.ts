/**
 * Write plays into Jellyfin's per-user item data AFTER the fact — for plays
 * made while the server was unreachable (the play outbox). A live play is
 * reported through `/Sessions/Playing` (jellyfinPlayback.ts); that only works
 * at the moment of playing, and it stamps "now" as the play date. This writes
 * the user data fields directly: the play count goes up by the plays made, the
 * last-played date becomes the newest offline play (only if the server's is
 * older — a play made elsewhere since must stay the latest), a song is marked
 * played, and an audiobook keeps the position offline listening reached.
 * Rejects on failure so the caller can tell "unreachable" from "refused".
 */
import { request } from './jellyfinFetch';
import { getSession } from './sessionStore';
import { Unauthenticated } from './jellyfinErrors';
import type { PastPlays } from '../features/player/playOutbox';

const SECONDS_TO_TICKS = 10_000_000;

interface UserItemData {
  PlayCount?: number;
  LastPlayedDate?: string;
}

const later = (a: string, b: string | undefined): boolean =>
  !b || (Date.parse(a) || 0) > (Date.parse(b) || 0);

export async function recordPastPlays(itemId: string, past: PastPlays): Promise<void> {
  const userId = getSession()?.userId;
  if (!userId) throw new Unauthenticated();
  const path = `/UserItems/${itemId}/UserData?userId=${encodeURIComponent(userId)}`;
  const current = (await request<UserItemData | undefined>(path)) ?? {};
  const newest = later(past.lastAt, current.LastPlayedDate);
  const body: Record<string, unknown> = {
    PlayCount: (current.PlayCount ?? 0) + past.plays,
  };
  if (newest) body.LastPlayedDate = past.lastAt;
  if (!past.audiobook) body.Played = true;
  if (past.audiobook && newest && past.position !== undefined)
    body.PlaybackPositionTicks = Math.max(0, Math.round(past.position * SECONDS_TO_TICKS));
  await request(path, { method: 'POST', body });
}
