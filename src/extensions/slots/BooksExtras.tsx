import { IonButton, IonIcon } from '@ionic/react';
import { compassOutline } from 'ionicons/icons';
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { discoverBooksPath } from '../discover/discoverPaths';
import { isExtensionEnabled } from '../flags';

const DiscoverPrompt = lazy(() =>
  import('../discover/DiscoverPrompt').then((m) => ({ default: m.DiscoverPrompt })),
);

/** The Books tab's compass: "Discover books" in the page bar, only where the
 * server offers book discovery. */
export function DiscoverBooksButton() {
  if (!isExtensionEnabled('bookDiscover')) return null;
  return (
    <IonButton routerLink={discoverBooksPath()} data-testid="audiobooks-discover">
      <IonIcon slot="icon-only" icon={compassOutline} aria-label="Discover books" />
    </IonButton>
  );
}

/** "Not on Cadence? Add it" under an empty Books search, leading into Discover
 * books pre-filled with the query. Same lazy latch as SearchEmptyExtras: the
 * prompt's code loads the first time a search comes up empty on a server that
 * offers it, and stays mounted after. */
export function BooksSearchEmptyExtras({ query, show }: { query: string; show: boolean }) {
  const [armed, setArmed] = useState(show);
  useEffect(() => {
    if (show) setArmed(true);
  }, [show]);
  if (!armed || !isExtensionEnabled('bookDiscover')) return null;
  return (
    <Suspense fallback={null}>
      <DiscoverPrompt query={query} show={show} target="books" />
    </Suspense>
  );
}

/** A link into Discover books for core copy ("Find great books on the Discover
 * tab!"). Where the server offers no book discovery it renders `fallback`
 * instead, so the sentence never points at a tab that is not there. */
export function DiscoverBooksLink({
  children,
  fallback,
  className,
}: {
  children: ReactNode;
  fallback: ReactNode;
  className?: string;
}) {
  if (!isExtensionEnabled('bookDiscover')) return <>{fallback}</>;
  return (
    <Link to={discoverBooksPath()} className={className} data-testid="bookshelf-discover-link">
      {children}
      <span className="bookshelf-empty__cta-pill">
        <IonIcon icon={compassOutline} aria-hidden="true" />
        Go to Discover
      </span>
    </Link>
  );
}
