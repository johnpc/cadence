import { IonAlert, type AlertInput } from '@ionic/react';
import { useMemo } from 'react';
import { finishedInputValue, localToday } from './finishedDate';
import type { Book } from './groupBooks';
import { useFinishedDate } from './useFinishedDate';

/** The "Finished on" date prompt behind "Set finished date…" (row menu) and the
 * book page's "Change date": a native date field seeded with the current finish
 * date, capped at today. Saving re-stamps every part with that day; a day the
 * hook refuses (future, incomplete) keeps the prompt open for a correction.
 * Mounted only while open (a list of 200 books must not carry 200 idle alerts). */
export function FinishedDateAlert({ book, onClose }: { book: Book; onClose: () => void }) {
  const { setDay } = useFinishedDate(book);
  const today = localToday();
  // One array per (book, day): a fresh literal each render makes Ionic rebuild
  // the alert's inputs and drop the date being picked (see playlistNameInputs).
  const seed = finishedInputValue(book) || today;
  const inputs = useMemo<AlertInput[]>(
    () => [{ name: 'day', type: 'date', value: seed, max: today }],
    [seed, today],
  );
  return (
    <IonAlert
      isOpen
      header="Finished on"
      subHeader={book.title}
      inputs={inputs}
      buttons={[
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Save',
          // Returning false keeps an Ionic alert open.
          handler: (data: { day?: string }) => setDay(data.day ?? '') === 'saved',
        },
      ]}
      onDidDismiss={onClose}
    />
  );
}
