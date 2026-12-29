import { IonIcon } from '@ionic/react';
import { compassOutline } from 'ionicons/icons';
import { Link } from 'react-router-dom';
import { isExtensionEnabled } from '../flags';
import { discoverSearchPath } from './discoverPaths';
import './discoverPrompt.css';

/** "Not on Cadence? Add it" — under an empty Search, when Discover is on. Links
 * into the Discover tab pre-filled with the query, so a fruitless search flows
 * straight into adding what's missing. Renders nothing otherwise. */
export function DiscoverPrompt({ query, show }: { query: string; show: boolean }) {
  if (!show || !query.trim() || !isExtensionEnabled('discover')) return null;
  return (
    <div className="discover-prompt" data-testid="search-discover-prompt">
      <p className="discover-prompt__text cad-meta">Not on Cadence?</p>
      <Link
        className="discover-prompt__cta"
        to={discoverSearchPath(query)}
        data-testid="search-discover-cta"
        aria-label={`Add “${query.trim()}” to Cadence`}
      >
        <IonIcon icon={compassOutline} aria-hidden="true" />
        Add it
      </Link>
    </div>
  );
}
