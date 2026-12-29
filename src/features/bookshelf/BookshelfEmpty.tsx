import { IonIcon } from '@ionic/react';
import { compassOutline, libraryOutline } from 'ionicons/icons';
import { Link } from 'react-router-dom';
import { SHELF_COPY } from '../audiobook/audiobookCopy';
import { DiscoverBooksLink } from '../../extensions/slots/BooksExtras';
import { CATALOG_PATH } from './catalogPath';
import './bookshelf.css';

/** A bookshelf with nothing on it yet: not a blank page, an invitation — to the
 * Discover tab where there is one (the way to find great books), and always to
 * everything already on Cadence. */
export function BookshelfEmpty({ catalogCount }: { catalogCount: number }) {
  return (
    <div className="bookshelf-empty" data-testid="bookshelf-empty">
      <IonIcon className="bookshelf-empty__icon" icon={libraryOutline} aria-hidden="true" />
      <DiscoverBooksLink
        className="bookshelf-empty__cta"
        fallback={<p className="bookshelf-empty__text">{SHELF_COPY.emptyNoDiscover}</p>}
      >
        <p className="bookshelf-empty__text">{SHELF_COPY.empty}</p>
      </DiscoverBooksLink>
      <Link
        to={CATALOG_PATH}
        className="bookshelf-empty__browse cad-meta"
        data-testid="bookshelf-browse-cadence"
      >
        <IonIcon icon={compassOutline} aria-hidden="true" />
        {SHELF_COPY.browse(catalogCount)}
      </Link>
    </div>
  );
}
