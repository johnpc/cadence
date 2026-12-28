import { lazy, Suspense, useEffect, useState } from 'react';

const RequestPrompt = lazy(() =>
  import('../requests/RequestPrompt').then((m) => ({ default: m.RequestPrompt })),
);
const GrabPrompt = lazy(() =>
  import('../grab/GrabPrompt').then((m) => ({ default: m.GrabPrompt })),
);

/** What extensions offer under an empty search: "request it" (Lidarr) and
 * "grab it" (Music Grabber). Each renders nothing when its extension is off.
 * Both are acquisition tools that need a server, so they load the first time a
 * search comes up empty — never in the app entry chunk (50 kB gzipped budget)
 * and never needed offline. The latch keeps them mounted once loaded. */
export function SearchEmptyExtras({ query, show }: { query: string; show: boolean }) {
  const [armed, setArmed] = useState(show);
  useEffect(() => {
    if (show) setArmed(true);
  }, [show]);
  if (!armed) return null;
  return (
    <Suspense fallback={null}>
      <RequestPrompt query={query} show={show} />
      <GrabPrompt query={query} show={show} />
    </Suspense>
  );
}
