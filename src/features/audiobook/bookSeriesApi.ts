import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { usePluginConfigHydrated } from '../../lib/pluginConfigHydration';
import { bookScoresEnabled } from '../../lib/runtimeConfig';
import { getBookScores, type BookScoresResponse } from './bookScoresApi';
import type { Book } from './groupBooks';
import {
  resolveSeries,
  type SeriesEntry,
  type SeriesInfo,
  type SeriesResolver,
} from './seriesIndex';

/** The series slice of the plugin's `GET /Cadence/Books/Scores` reply — the
 * same fetch as the score line (bookScoresApi), on the same query key, so the
 * two surfaces never ask twice. One entry per PART item id, so a grouped book is
 * found by any of its parts. */
const indexSeries = (res: BookScoresResponse): ReadonlyMap<string, SeriesEntry> =>
  new Map(
    res.Scores.map((s) => [
      s.ItemId,
      { SeriesName: s.SeriesName ?? null, SeriesPosition: s.SeriesPosition ?? null },
    ]),
  );

/** bookScoresEnabled(), re-read once the plugin config has settled (the Books
 * list can mount before /Cadence/Config returns on a cold start). Local rather
 * than useBookScores' copy so this module has no React import from it (tests
 * mock that module down to useBookScore). */
function useBookScoresEnabled(): boolean {
  usePluginConfigHydrated();
  return bookScoresEnabled();
}

/** The server's series data, as a lookup by part id. Empty on a server without
 * the plugin — then every book falls back to its title (resolveSeries). */
function useSeriesEntries(): ReadonlyMap<string, SeriesEntry> {
  const enabled = useBookScoresEnabled();
  const q = useQuery({
    queryKey: ['book-scores'],
    queryFn: getBookScores,
    enabled,
    staleTime: 3_600_000,
    select: indexSeries,
  });
  return q.data ?? EMPTY;
}
const EMPTY: ReadonlyMap<string, SeriesEntry> = new Map();

/** A resolver answering a book's series — server data first (by its first part
 * or any part, since the plugin and groupBooks may order parts differently),
 * title parse second. Stable while the data is. */
export function useSeriesResolver(): SeriesResolver {
  const entries = useSeriesEntries();
  return useCallback(
    (book: Book) =>
      resolveSeries(
        book,
        entries.get(book.id) ?? book.parts.map((p) => entries.get(p.Id)).find(Boolean),
      ),
    [entries],
  );
}

/** One book's series, or null. */
export function useBookSeries(book: Book): SeriesInfo | null {
  return useSeriesResolver()(book);
}
