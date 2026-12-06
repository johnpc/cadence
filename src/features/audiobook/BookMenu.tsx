import { useState } from 'react';
import { IonActionSheet, IonIcon } from '@ionic/react';
import { ellipsisHorizontal } from 'ionicons/icons';
import { bookMenuButtons, type BookMenuActions } from './bookMenuButtons';

/** A book row's "…" overflow: play/resume, Want to read, mark finished,
 * download and share — the row shows state, this is where you act on it. */
export function BookMenu({ title, actions }: { title: string; actions: BookMenuActions }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="book-row__more"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        data-testid="book-row-more"
        aria-label={`More options for ${title}`}
        aria-haspopup="menu"
      >
        <IonIcon icon={ellipsisHorizontal} />
      </button>
      {/* Mounted only while open: a list of 200 books must not carry 200 idle
          overlay hosts in the DOM. */}
      {open && (
        <IonActionSheet
          isOpen
          header={title}
          buttons={bookMenuButtons(actions)}
          onDidDismiss={() => setOpen(false)}
        />
      )}
    </>
  );
}
