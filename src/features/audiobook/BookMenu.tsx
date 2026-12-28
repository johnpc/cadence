import { IonActionSheet, IonAlert, IonIcon } from '@ionic/react';
import { ellipsisHorizontal } from 'ionicons/icons';
import { useOverlay } from '../../lib/useOverlay';
import { bookMenuButtons, type BookMenuActions } from './bookMenuButtons';

/** A book row's "…" overflow: play/resume, Want to read, mark finished, clear
 * progress, download and share — the row shows state, this is where you act on
 * it. Clearing progress loses the saved place for good, so it asks first. */
export function BookMenu({ title, actions }: { title: string; actions: BookMenuActions }) {
  const { open, show, closed } = useOverlay<'menu' | 'confirm-clear'>();
  const { clearProgress } = actions;
  return (
    <>
      <button
        type="button"
        className="book-row__more"
        onClick={(e) => {
          e.stopPropagation();
          show('menu');
        }}
        data-testid="book-row-more"
        aria-label={`More options for ${title}`}
        aria-haspopup="menu"
      >
        <IonIcon icon={ellipsisHorizontal} />
      </button>
      {/* Mounted only while open: a list of 200 books must not carry 200 idle
          overlay hosts in the DOM. */}
      {open === 'menu' && (
        <IonActionSheet
          isOpen
          header={title}
          buttons={bookMenuButtons({
            ...actions,
            clearProgress: clearProgress && (() => show('confirm-clear')),
          })}
          onDidDismiss={() => closed('menu')}
        />
      )}
      {open === 'confirm-clear' && (
        <IonAlert
          isOpen
          header="Clear progress?"
          message={`“${title}” leaves Continue listening, and will start from the beginning next time.`}
          buttons={[
            { text: 'Cancel', role: 'cancel' },
            { text: 'Clear', role: 'destructive', handler: () => clearProgress?.() },
          ]}
          onDidDismiss={() => closed('confirm-clear')}
        />
      )}
    </>
  );
}
