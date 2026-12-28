import { IonIcon } from '@ionic/react';
import { ellipsisHorizontal } from 'ionicons/icons';
import type { BookmarkRecord } from './bookBookmarksApi';
import { bookmarkTime } from './bookmarkText';

/** One bookmark in a book's list: the moment (tap → jump there), its chapter,
 * and the note when there is one; a "…" opens the row's actions. */
export function BookmarkRow({
  bookmark,
  onJump,
  onMenu,
}: {
  bookmark: BookmarkRecord;
  onJump: () => void;
  onMenu: () => void;
}) {
  return (
    <div className="bookmark-row" data-testid="bookmark-row">
      <button
        type="button"
        className="bookmark-row__jump"
        onClick={onJump}
        data-testid="bookmark-row-jump"
        aria-label={`Go to ${bookmarkTime(bookmark)}${bookmark.Chapter ? `, ${bookmark.Chapter}` : ''}`}
      >
        <span className="bookmark-row__time" data-testid="bookmark-row-time">
          {bookmarkTime(bookmark)}
        </span>
        <span className="bookmark-row__body">
          {bookmark.Chapter && <span className="cad-kicker">{bookmark.Chapter}</span>}
          {bookmark.Note ? (
            <span className="bookmark-row__note" data-testid="bookmark-row-note">
              {bookmark.Note}
            </span>
          ) : (
            <span className="bookmark-row__note bookmark-row__note--empty">No note</span>
          )}
        </span>
      </button>
      <button
        type="button"
        className="book-row__more"
        onClick={onMenu}
        data-testid="bookmark-row-more"
        aria-label={`Options for the bookmark at ${bookmarkTime(bookmark)}`}
        aria-haspopup="menu"
      >
        <IonIcon icon={ellipsisHorizontal} />
      </button>
    </div>
  );
}
