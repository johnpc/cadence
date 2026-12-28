/**
 * Recording the play outbox: fold a user's pending plays per item and write
 * them to the server, dropping what it refuses and keeping what could not
 * reach it. Loaded with playOutboxSync, away from the entry bundle.
 */
import { HttpError, Unauthenticated } from '../../lib/jellyfinErrors';
import { getSession } from '../../lib/sessionStore';
import { pendingPlays, setPendingPlays, type PastPlays, type PendingPlay } from './playOutbox';

const userId = (): string => getSession()?.userId ?? '';

/** Fold a user's pending plays into one summary per item, in first-seen order. */
export function groupPlays(list: PendingPlay[]): Map<string, PastPlays> {
  const out = new Map<string, PastPlays>();
  for (const p of list) {
    const prev = out.get(p.id);
    const lastAt = prev && prev.lastAt > p.at ? prev.lastAt : p.at;
    const position = p.position ?? prev?.position;
    out.set(p.id, {
      plays: (prev?.plays ?? 0) + p.plays,
      lastAt,
      audiobook: p.audiobook || !!prev?.audiobook,
      ...(position !== undefined ? { position } : {}),
    });
  }
  return out;
}

/** True for a failure that means "couldn't reach the server" or "the session
 * is dead" (keep the plays), as opposed to the server refusing the item. */
export function shouldKeep(error: unknown): boolean {
  return !(error instanceof HttpError) || error instanceof Unauthenticated;
}

/**
 * Record every pending play for the signed-in user, one item at a time. An item
 * the server accepts is cleared; one it REJECTS (e.g. the track was deleted) is
 * dropped, never retried forever; when the server can't be reached the rest
 * stays for next time. Returns how many items reached the server.
 */
export async function flushPlays(
  send: (itemId: string, plays: PastPlays) => Promise<void>,
): Promise<number> {
  const user = userId();
  if (!user) return 0;
  let sent = 0;
  for (const [id, plays] of groupPlays(pendingPlays(user))) {
    try {
      await send(id, plays);
      sent++;
    } catch (err) {
      if (shouldKeep(err)) break; // still offline — stop, keep the rest
    }
    setPendingPlays(
      user,
      pendingPlays(user).filter((p) => p.id !== id),
    );
  }
  return sent;
}
