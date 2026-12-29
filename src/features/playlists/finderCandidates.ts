import type { JellyfinItem } from '../../lib/jellyfinTypes';
import type { AddState } from './AddableTrackRow';

/** The songs worth offering from a search hit list: only playable tracks
 * (albums/artists/playlists can't be added as one row), de-duped by id, capped
 * to `limit` so a broad term doesn't dump the whole catalogue under the box. */
export function songCandidates(results: JellyfinItem[], limit = 20): JellyfinItem[] {
  const seen = new Set<string>();
  const out: JellyfinItem[] = [];
  for (const item of results) {
    if (item.Type !== 'Audio' || !item.Id || seen.has(item.Id)) continue;
    seen.add(item.Id);
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}

/** How a candidate's Add control should read: already in the playlist (from the
 * server's track list), just added this visit (optimistic, before the refetch
 * lands), or still addable. A song already present stays VISIBLE with a check —
 * hiding it would make "is it in here?" unanswerable from the finder. */
export function addStateFor(
  track: JellyfinItem,
  existingIds: ReadonlySet<string>,
  addedIds: ReadonlySet<string>,
): AddState {
  if (existingIds.has(track.Id)) return 'in-playlist';
  if (addedIds.has(track.Id)) return 'added';
  return 'addable';
}
