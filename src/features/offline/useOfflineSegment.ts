import { useState } from 'react';
import type { OfflineLibrary } from './offlineLibraryData';

export type OfflineSegment = 'playlists' | 'artists' | 'albums' | 'audiobooks' | 'songs';

const SEGMENTS: OfflineSegment[] = ['playlists', 'artists', 'albums', 'audiobooks', 'songs'];

/** The offline library segments in display order, with the count for each so
 * empty ones can be hidden — an iPod only shows categories you actually have. */
export function offlineSegments(lib: OfflineLibrary): { key: OfflineSegment; count: number }[] {
  return SEGMENTS.map((key) => ({ key, count: lib[key].length }));
}

/** The segment a `?section=` query asks for (the offline home's "Show all"
 * links), or null when absent/unknown. */
export function segmentFromSearch(search: string): OfflineSegment | null {
  const value = new URLSearchParams(search).get('section');
  return SEGMENTS.find((s) => s === value) ?? null;
}

/** The currently selected segment, defaulting to `initial` (a "Show all" link's
 * section) or else the first non-empty one so the page never opens on a blank
 * tab. */
export function useOfflineSegment(
  lib: OfflineLibrary,
  initial: OfflineSegment | null = null,
): {
  segment: OfflineSegment;
  setSegment: (s: OfflineSegment) => void;
  available: { key: OfflineSegment; count: number }[];
} {
  const available = offlineSegments(lib).filter((s) => s.count > 0);
  const [segment, setSegment] = useState<OfflineSegment>(initial ?? 'playlists');
  const active = available.some((s) => s.key === segment)
    ? segment
    : (available[0]?.key ?? 'songs');
  return { segment: active, setSegment, available };
}
