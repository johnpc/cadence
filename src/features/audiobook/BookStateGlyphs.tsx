import { IonIcon } from '@ionic/react';
import { bookmark } from 'ionicons/icons';
import { DownloadBadge } from '../downloads/DownloadBadge';
import type { CollectionState } from '../downloads/useDownloadCollection';

/** The small state marks at the end of a book row's meta line: a bookmark when
 * the book is on Want to read, and the download badge (saved / downloading %).
 * Finished and progress are already words in the line. Renders nothing when
 * there is nothing to say, so the line keeps its room. */
export function BookStateGlyphs({
  wanted,
  downloadState,
  downloadFraction,
}: {
  wanted: boolean;
  downloadState: CollectionState;
  downloadFraction: number;
}) {
  const badge =
    downloadState === 'downloaded' || downloadState === 'downloading' ? downloadState : 'none';
  if (!wanted && badge === 'none') return null;
  return (
    <span className="book-row__glyphs" data-testid="book-state-glyphs">
      {wanted && (
        <span
          className="book-row__glyph"
          data-testid="book-wanted-glyph"
          aria-label="On your Want to read list"
          title="Want to read"
        >
          <IonIcon icon={bookmark} aria-hidden="true" />
        </span>
      )}
      <DownloadBadge status={badge} fraction={downloadFraction} />
    </span>
  );
}
