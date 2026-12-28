import { IonIcon } from '@ionic/react';
import { pinOutline } from 'ionicons/icons';
import { useCaptureBookmark } from './useCaptureBookmark';

/** The player's bookmark button: one tap pins the moment being heard (see
 * useCaptureBookmark). Sits in the audiobook seek row beside the speed pill;
 * renders nothing when the server has nowhere to keep bookmarks. A pin, so it
 * never reads as the Want-to-read ribbon. */
export function BookmarkButton() {
  const capture = useCaptureBookmark();
  if (!capture) return null;
  return (
    <button
      type="button"
      className="ab-seek__btn ab-seek__aux"
      onClick={capture}
      aria-label="Bookmark this moment"
      title="Bookmark this moment"
      data-testid="bookmark-now"
    >
      <IonIcon icon={pinOutline} />
    </button>
  );
}
