import { IonActionSheet, IonAlert, IonIcon } from '@ionic/react';
import { ellipsisHorizontal } from 'ionicons/icons';
import { useState } from 'react';
import { useOverlay } from '../../lib/useOverlay';
import { usePlayer } from '../player/usePlayer';
import { useToast } from '../toast/useToast';
import type { BookmarkRecord } from './bookBookmarksApi';
import { bookmarkEditorStore } from './bookmarkEditorStore';
import { bookmarkMenuButtons } from './bookmarkMenuButtons';
import { BookmarkRow } from './BookmarkRow';
import { bookmarksAsText, bookmarkTime } from './bookmarkText';
import type { Book } from './groupBooks';
import { jumpToBookmark } from './jumpToBookmark';
import {
  useBookBookmarks,
  useBookBookmarksEnabled,
  useBookmarkMutations,
} from './useBookBookmarks';
import './bookBookmarks.css';

/** Copy text to the clipboard; false when the platform has none or refuses. */
async function copyText(text: string): Promise<boolean> {
  if (!navigator.clipboard) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * The Bookmarks section of a book's page: every moment the user marked, in
 * listening order — tap one to go there, "…" to add/edit its note or delete it
 * (after a confirm); the section's own "…" copies the whole list as text for a
 * book club. Renders nothing without the plugin or when there is nothing marked.
 */
export function BookBookmarks({ book }: { book: Book }) {
  const enabled = useBookBookmarksEnabled();
  const bookmarks = useBookBookmarks(enabled ? book.id : null);
  const { remove } = useBookmarkMutations(book.id);
  const player = usePlayer();
  const toast = useToast();
  const sheet = useOverlay<'list' | 'row' | 'confirm-delete'>();
  const [picked, setPicked] = useState<BookmarkRecord | null>(null);
  if (!enabled || bookmarks.length === 0) return null;

  const author = book.book.AlbumArtist ?? book.book.Artists?.[0] ?? '';
  const jump = (b: BookmarkRecord) => {
    if (!jumpToBookmark(player, book, b)) toast("That part of the book isn't here anymore");
  };
  const copy = () =>
    void copyText(bookmarksAsText({ title: book.title, author }, bookmarks)).then((ok) =>
      toast(ok ? 'Bookmarks copied' : "Couldn't copy"),
    );

  return (
    <section data-testid="book-bookmarks">
      <div className="bookmarks__head">
        <h2 className="cad-headline">Bookmarks</h2>
        <button
          type="button"
          className="book-row__more"
          onClick={() => sheet.show('list')}
          data-testid="bookmarks-more"
          aria-label="Bookmark list options"
          aria-haspopup="menu"
        >
          <IonIcon icon={ellipsisHorizontal} />
        </button>
      </div>
      {bookmarks.map((b) => (
        <BookmarkRow
          key={b.Id}
          bookmark={b}
          onJump={() => jump(b)}
          onMenu={() => {
            setPicked(b);
            sheet.show('row');
          }}
        />
      ))}
      {sheet.open === 'list' && (
        <IonActionSheet
          isOpen
          header="Bookmarks"
          buttons={[
            { text: 'Copy bookmarks as text', handler: copy },
            { text: 'Cancel', role: 'cancel' },
          ]}
          onDidDismiss={() => sheet.closed('list')}
        />
      )}
      {sheet.open === 'row' && picked && (
        <IonActionSheet
          isOpen
          header={bookmarkTime(picked)}
          buttons={bookmarkMenuButtons({
            hasNote: !!picked.Note,
            jump: () => jump(picked),
            editNote: () => bookmarkEditorStore.set({ bookId: book.id, bookmark: picked }),
            remove: () => sheet.show('confirm-delete'),
          })}
          onDidDismiss={() => sheet.closed('row')}
        />
      )}
      {sheet.open === 'confirm-delete' && picked && (
        <IonAlert
          isOpen
          header="Delete bookmark?"
          message={`The bookmark at ${bookmarkTime(picked)}${picked.Note ? ' and its note' : ''} will be gone for good.`}
          buttons={[
            { text: 'Cancel', role: 'cancel' },
            { text: 'Delete', role: 'destructive', handler: () => remove(picked.Id) },
          ]}
          onDidDismiss={() => sheet.closed('confirm-delete')}
        />
      )}
    </section>
  );
}
