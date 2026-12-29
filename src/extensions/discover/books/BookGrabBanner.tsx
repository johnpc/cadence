import { IonIcon } from '@ionic/react';
import { alertCircleOutline } from 'ionicons/icons';
import { bookGrabBanner } from './bookCopy';
import type { BookGrabStatus } from './bookDiscoverTypes';
import './discoverBooks.css';

/** The one line that says book downloads are not working right now and why
 * (BookGrab's own words), so a greyed "Can't add right now" is never a mystery.
 * Renders nothing while BookGrab is ready or its health is still unknown. */
export function BookGrabBanner({ status }: { status: BookGrabStatus | undefined }) {
  const text = bookGrabBanner(status);
  if (!text) return null;
  return (
    <div className="dbanner" role="alert" data-testid="bookgrab-banner" data-state={status?.State}>
      <IonIcon icon={alertCircleOutline} aria-hidden="true" />
      <p className="dbanner__text">{text}</p>
    </div>
  );
}
