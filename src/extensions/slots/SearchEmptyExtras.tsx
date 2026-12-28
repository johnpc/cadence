import { lazy, Suspense, useEffect, useState } from 'react';
import { isExtensionEnabled } from '../flags';

const RequestPrompt = lazy(() =>
  import('../requests/RequestPrompt').then((m) => ({ default: m.RequestPrompt })),
);
const GrabPrompt = lazy(() =>
  import('../grab/GrabPrompt').then((m) => ({ default: m.GrabPrompt })),
);

/** What extensions offer under an empty search: "request it" (Lidarr) and
 * "grab it" (Music Grabber). Each is an acquisition tool that needs a server,
 * so its code loads the first time a search comes up empty AND the deployment
 * offers it — never in the app entry chunk (50 kB gzipped budget), never on a
 * server without the extension, never offline. The latch keeps a loaded prompt
 * mounted. */
export function SearchEmptyExtras({ query, show }: { query: string; show: boolean }) {
  const [armed, setArmed] = useState(show);
  useEffect(() => {
    if (show) setArmed(true);
  }, [show]);
  if (!armed) return null;
  return (
    <Suspense fallback={null}>
      {isExtensionEnabled('requests') && <RequestPrompt query={query} show={show} />}
      {isExtensionEnabled('grab') && <GrabPrompt query={query} show={show} />}
    </Suspense>
  );
}
