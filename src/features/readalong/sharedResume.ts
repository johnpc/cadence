import { getReadAlongBook, getSharedPosition } from './storytellerApi';
import { decideResume } from './resumeDecision';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

/**
 * The Storyteller half of an audiobook's resume: ask the plugin for the shared
 * position (a chapter read on the couch) and let the newer of it and the live
 * Jellyfin position win.
 *
 * Its own module so it loads only when a book actually starts — a listener who
 * only plays music never downloads the bridge (see storytellerResume, and the
 * entry budget in .size-limit.json).
 */
export async function sharedResumeSeconds(
  item: JellyfinItem,
  local: number | null,
  durationSeconds: number,
): Promise<number | null> {
  const [shared, book] = await Promise.all([
    getSharedPosition(item.Id).catch(() => null),
    getReadAlongBook(item.Id).catch(() => null),
  ]);
  const decision = decideResume({
    local,
    shared,
    parts: book?.Parts ?? [],
    itemId: item.Id,
    durationSeconds,
  });
  return decision.source === 'none' ? null : decision.seconds;
}
