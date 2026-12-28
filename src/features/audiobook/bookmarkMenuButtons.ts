import type { SheetButton } from './bookMenuButtons';

/** The "…" sheet for one bookmark: jump there, add or edit its note, delete. */
export function bookmarkMenuButtons(a: {
  hasNote: boolean;
  jump: () => void;
  editNote: () => void;
  remove: () => void;
}): SheetButton[] {
  return [
    { text: 'Go to bookmark', handler: a.jump },
    { text: a.hasNote ? 'Edit note' : 'Add note', handler: a.editNote },
    { text: 'Delete bookmark', role: 'destructive', handler: a.remove },
    { text: 'Cancel', role: 'cancel' },
  ];
}
