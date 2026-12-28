/**
 * Plays the server hasn't heard about yet. A track that started while Jellyfin
 * couldn't be reached (offline mode, no network) is kept here — on disk, per
 * user, so it survives an app restart — and recorded when the connection comes
 * back, so play counts, "Recently played" and anything that reads the last
 * play date (the novatorem card) catch up. An audiobook keeps its last position
 * too, so the server resumes where offline listening stopped.
 *
 * One entry per play START; an entry with `plays: 0` carries only a position
 * (the Start itself landed, the connection dropped later). Recording them is
 * playOutboxFlush (its own chunk — this module is in the entry).
 */
import { createStore } from '../../lib/store';
import { getSession } from '../../lib/sessionStore';

export interface PendingPlay {
  id: string;
  /** When the play started (ISO 8601) — becomes the item's last-played date. */
  at: string;
  audiobook: boolean;
  /** 1 for a Start the server never saw; 0 for a position-only entry. */
  plays: number;
  /** An audiobook's last known position, in seconds. */
  position?: number;
}

/** What the server is told about one item: every pending play, folded. */
export interface PastPlays {
  plays: number;
  /** The newest play start among them (ISO 8601). */
  lastAt: string;
  audiobook: boolean;
  position?: number;
}

/** userId → pending plays, oldest first. */
export type PlayOutbox = Record<string, PendingPlay[]>;

/** The most entries kept per user; the oldest go first when exceeded. */
export const MAX_PENDING_PLAYS = 500;

const isPending = (p: unknown): p is PendingPlay =>
  !!p &&
  typeof p === 'object' &&
  typeof (p as PendingPlay).id === 'string' &&
  typeof (p as PendingPlay).at === 'string' &&
  typeof (p as PendingPlay).plays === 'number';

/** Repair what came back from disk: junk payloads and entries are dropped. */
export function parsePlayOutbox(raw: unknown): PlayOutbox {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: PlayOutbox = {};
  for (const [user, list] of Object.entries(raw as Record<string, unknown>)) {
    const kept = Array.isArray(list) ? list.filter(isPending) : [];
    if (kept.length) out[user] = kept;
  }
  return out;
}

export const playOutboxStore = createStore<PlayOutbox>(
  {},
  { persistKey: 'cadence.play-outbox', parse: parsePlayOutbox },
);

const userId = (): string => getSession()?.userId ?? '';

/** The signed-in user's pending plays, oldest first. */
export function pendingPlays(user: string = userId()): PendingPlay[] {
  return playOutboxStore.get()[user] ?? [];
}

/** Replace a user's pending plays (keeping at most the newest MAX). */
export function setPendingPlays(user: string, list: PendingPlay[]): void {
  const box = { ...playOutboxStore.get() };
  const kept = list.slice(-MAX_PENDING_PLAYS);
  if (kept.length) box[user] = kept;
  else delete box[user];
  playOutboxStore.set(box);
}

/** Add plays the server never saw (from this engine, or drained from the
 * native one) to the signed-in user's outbox. */
export function addPendingPlays(plays: PendingPlay[]): void {
  const user = userId();
  if (!user || !plays.length) return;
  setPendingPlays(user, [...pendingPlays(user), ...plays]);
}

/** Keep a play Start the server did not take. */
export function queuePlay(id: string, audiobook: boolean, at = new Date().toISOString()): void {
  addPendingPlays([{ id, at, audiobook, plays: 1 }]);
}

/**
 * Keep an audiobook's position the server did not take. Goes on the book's
 * latest pending entry; when there is none (the Start landed, the connection
 * dropped later) a position-only entry is added so the place still reaches the
 * server.
 */
export function notePosition(id: string, position: number, at = new Date().toISOString()): void {
  const user = userId();
  if (!user || !(position > 0)) return;
  const list = [...pendingPlays(user)];
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].id === id) {
      list[i] = { ...list[i], position };
      return setPendingPlays(user, list);
    }
  }
  setPendingPlays(user, [...list, { id, at, audiobook: true, plays: 0, position }]);
}
