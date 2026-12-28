import { IonIcon } from '@ionic/react';
import { bookmarkOutline } from 'ionicons/icons';
import { useCaptureBookmark } from './useCaptureBookmark';

/** The player's bookmark button: one tap marks the moment being heard (see
 * useCaptureBookmark). Sits in the audiobook seek row beside the speed pill;
 * renders nothing when the server has nowhere to keep bookmarks. */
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
      <IonIcon icon={bookmarkOutline} />
    </button>
  );
}
