import { lazy, Suspense } from 'react';
import { useStore } from '../../lib/store';
import { bookmarkEditorStore } from './bookmarkEditorStore';

const Editor = lazy(() =>
  import('./BookmarkNoteEditor').then((m) => ({ default: m.BookmarkNoteEditor })),
);

/**
 * The one place the bookmark note editor renders, mounted once in the shell
 * (beside the mini-player) so "Add note" works wherever the bookmark was made —
 * the full player, a book's page. Loads its code the first time a note is
 * asked for, keeping the editor out of the app entry chunk.
 */
export function LazyBookmarkEditorHost() {
  const edit = useStore(bookmarkEditorStore);
  if (!edit) return null;
  return (
    <Suspense fallback={null}>
      <Editor key={edit.bookmark.Id} edit={edit} onClose={() => bookmarkEditorStore.set(null)} />
    </Suspense>
  );
}
