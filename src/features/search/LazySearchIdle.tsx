import { lazy, Suspense, type ComponentProps } from 'react';
import type { SearchIdle } from './SearchIdle';

const Idle = lazy(() => import('./SearchIdle').then((m) => ({ default: m.SearchIdle })));

/**
 * The idle Search screen (recent searches + the genre grid), loaded when Search
 * first shows it, so the genre list and tile styles stay out of the app entry
 * chunk (50 kB gzipped budget, see .size-limit.json). The chunk is tiny and
 * cached after the first visit.
 */
export function LazySearchIdle(props: ComponentProps<typeof SearchIdle>) {
  return (
    <Suspense fallback={null}>
      <Idle {...props} />
    </Suspense>
  );
}
