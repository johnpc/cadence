import { IonIcon } from '@ionic/react';
import { chevronForward, libraryOutline } from 'ionicons/icons';
import { Link } from 'react-router-dom';
import { SHELF_COPY } from '../audiobook/audiobookCopy';
import { CATALOG_PATH } from './catalogPath';
import './bookshelf.css';

/** The quiet row under your bookshelf that leads to everything on Cadence —
 * the whole catalog is always one tap away, never in the way. */
export function BrowseCadenceRow({ count }: { count: number }) {
  return (
    <Link to={CATALOG_PATH} className="browse-cadence" data-testid="bookshelf-browse-cadence">
      <IonIcon icon={libraryOutline} aria-hidden="true" />
      <span className="browse-cadence__label">{SHELF_COPY.browse(count)}</span>
      <IonIcon icon={chevronForward} aria-hidden="true" />
    </Link>
  );
}
