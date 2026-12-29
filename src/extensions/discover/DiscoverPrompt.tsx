import { IonIcon } from '@ionic/react';
import { compassOutline } from 'ionicons/icons';
import { Link } from 'react-router-dom';
import { isExtensionEnabled } from '../flags';
import { discoverBooksPath, discoverSearchPath } from './discoverPaths';
import './discoverPrompt.css';

/** Which half of Discover the prompt leads to: music (the Search tab) or books
 * (the Books tab's own search). */
export type DiscoverTarget = 'music' | 'books';

const TARGET = {
  music: { flag: 'discover', path: discoverSearchPath },
  books: { flag: 'bookDiscover', path: discoverBooksPath },
} as const;

/** "Not on Cadence? Add it" — under an empty search, when that half of Discover
 * is on. Links into Discover pre-filled with the query, so a fruitless search
 * flows straight into adding what's missing. Renders nothing otherwise. */
export function DiscoverPrompt({
  query,
  show,
  target = 'music',
}: {
  query: string;
  show: boolean;
  target?: DiscoverTarget;
}) {
  if (!show || !query.trim() || !isExtensionEnabled(TARGET[target].flag)) return null;
  return (
    <div className="discover-prompt" data-testid="search-discover-prompt">
      <p className="discover-prompt__text cad-meta">Not on Cadence?</p>
      <Link
        className="discover-prompt__cta"
        to={TARGET[target].path(query)}
        data-testid="search-discover-cta"
        aria-label={`Add “${query.trim()}” to Cadence`}
      >
        <IonIcon icon={compassOutline} aria-hidden="true" />
        Add it
      </Link>
    </div>
  );
}
