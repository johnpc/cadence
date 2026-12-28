import { IonButton, IonModal } from '@ionic/react';
import { useState } from 'react';
import { useToast } from '../toast/useToast';
import type { BookmarkEdit } from './bookmarkEditorStore';
import { bookmarkTime } from './bookmarkText';
import { useBookmarkMutations } from './useBookBookmarks';
import './bookmarkNoteEditor.css';

/** Whether a save is in flight — one value, not a boolean pair. */
type SaveState = 'idle' | 'saving';

/** The note editor for one bookmark: a sheet with the moment it marks, a plain
 * textarea, Save / Cancel. A save that fails keeps the sheet open with the text
 * intact (the hook already toasted why); a successful one closes it. */
export function BookmarkNoteEditor({ edit, onClose }: { edit: BookmarkEdit; onClose: () => void }) {
  const { bookmark } = edit;
  const [note, setNote] = useState(bookmark.Note ?? '');
  const [state, setState] = useState<SaveState>('idle');
  const { setNote: save } = useBookmarkMutations(edit.bookId);
  const toast = useToast();
  const where = [bookmarkTime(bookmark), bookmark.Chapter].filter(Boolean).join(' · ');

  const submit = async () => {
    setState('saving');
    const ok = await save(bookmark.Id, note);
    setState('idle');
    if (ok) {
      toast(note.trim() ? 'Note saved' : 'Note removed');
      onClose();
    }
  };

  return (
    <IonModal isOpen onDidDismiss={onClose} className="bookmark-note-modal">
      <form
        className="bookmark-note"
        data-testid="bookmark-note-editor"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <span className="cad-kicker">{bookmark.Note ? 'Edit note' : 'Add a note'}</span>
        <h2 className="cad-headline bookmark-note__where" data-testid="bookmark-note-where">
          {where}
        </h2>
        <textarea
          className="bookmark-note__text"
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
          placeholder="What made you stop here?"
          rows={5}
          maxLength={2000}
          autoFocus
          aria-label="Note"
          data-testid="bookmark-note-text"
        />
        <div className="bookmark-note__actions">
          <IonButton
            fill="clear"
            type="button"
            onClick={onClose}
            data-testid="bookmark-note-cancel"
          >
            Cancel
          </IonButton>
          <IonButton type="submit" disabled={state === 'saving'} data-testid="bookmark-note-save">
            Save
          </IonButton>
        </div>
      </form>
    </IonModal>
  );
}
