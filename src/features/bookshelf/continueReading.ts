import type { JellyfinItem } from '../../lib/jellyfinTypes';

/** One card per book, from the in-progress PART items the server lists (a
 * multi-part book can have several parts under way) — the most recent first,
 * keyed by the book they belong to. Pure. */
export function readingBooks(parts: JellyfinItem[]): JellyfinItem[] {
  const seen = new Set<string>();
  const out: JellyfinItem[] = [];
  for (const p of parts) {
    const key = p.Album ?? p.Name;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  return out;
}

/** This part's own progress, 0..1 — exact for a single-file book, the current
 * part's share for a multi-part one. */
export function partFraction(p: JellyfinItem): number {
  const total = p.RunTimeTicks ?? 0;
  if (total <= 0) return 0;
  return Math.min(1, (p.UserData?.PlaybackPositionTicks ?? 0) / total);
}
