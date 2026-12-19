import { Redirect, useParams } from 'react-router-dom';

export type OfflineKind = 'album' | 'artist' | 'playlist' | 'audiobook';

/** While Offline mode is on, a collection's regular page (`/album/:id`, …) is
 * served from the downloads instead: the route redirects to the offline group
 * page, which shows the downloaded tracks or says "Not available offline". So
 * every link in the app — a track's album, a "Playing from" header, a shared
 * URL — still lands somewhere useful without touching the server. */
export function OfflineRedirect({ kind }: { kind: OfflineKind }) {
  const { id } = useParams<{ id: string }>();
  return <Redirect to={`/offline/${kind}/${encodeURIComponent(id)}`} />;
}
