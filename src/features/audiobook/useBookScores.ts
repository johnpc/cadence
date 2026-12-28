import { useQuery } from '@tanstack/react-query';
import { usePluginConfigHydrated } from '../../lib/pluginConfigHydration';
import { bookScoresEnabled } from '../../lib/runtimeConfig';
import { getBookScores } from './bookScoresApi';
import { EMPTY_SCORES, indexScores, scoreOf, type BookScore, type ScoreIndex } from './bookScores';

/** bookScoresEnabled(), re-read once the plugin config (/Cadence/Config)
 * settles — the Books list can mount before that fetch returns. */
export function useBookScoresEnabled(): boolean {
  usePluginConfigHydrated();
  return bookScoresEnabled();
}

/** Every book's community score, in ONE shared query (each row observes the
 * same cache entry); fetched only when the server serves scores. The plugin
 * refreshes daily, so an hour of staleness is nothing. */
export function useBookScores(): ScoreIndex {
  const enabled = useBookScoresEnabled();
  const q = useQuery({
    queryKey: ['book-scores'],
    queryFn: getBookScores,
    enabled,
    staleTime: 3_600_000,
    select: indexScores,
  });
  return enabled ? (q.data ?? EMPTY_SCORES) : EMPTY_SCORES;
}

/** One book's score, or null while unknown / unscored / feature off. */
export function useBookScore(book: {
  book: { Id: string };
  parts: { Id: string }[];
}): BookScore | null {
  return scoreOf(useBookScores(), book);
}
