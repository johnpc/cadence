import type { CollectionState } from '../downloads/useDownloadCollection';

/** What the row menu can do to a book, plus the state its labels reflect. */
export interface BookMenuActions {
  /** Start (or resume) the book. `started` picks the label. */
  play: () => void;
  started: boolean;
  /** Shortlist (Want to read) — or, with a bookshelf (`shelf`), add to / remove
   * from your bookshelf; `wanted` is then "on the shelf". */
  toggleWanted: () => void;
  wanted: boolean;
  shelf: boolean;
  toggleFinished: () => void;
  finished: boolean;
  /** Forget the saved place; null when there is none to forget. */
  clearProgress: (() => void) | null;
  /** Open the "Finished on" date prompt (offered only for a finished book). */
  setFinishedDate: () => void;
  toggleDownload: () => void;
  downloadState: CollectionState;
  share: () => void;
}

export interface SheetButton {
  text: string;
  role?: 'cancel' | 'destructive';
  handler?: () => void;
}

function downloadLabel(state: CollectionState): string {
  if (state === 'downloaded') return 'Remove download';
  if (state === 'downloading') return 'Downloading…';
  return 'Download';
}

function shortlistLabel(a: BookMenuActions): string {
  if (a.shelf) return a.wanted ? 'Remove from your bookshelf' : 'Add to your bookshelf';
  return a.wanted ? 'Remove from Want to read' : 'Add to Want to read';
}

/** The "…" menu for a book row: every per-book action in one sheet, so the row
 * itself is cover + title + state. A finished book also offers to change WHEN
 * it was finished (its place in the reading log). Pure so the labels follow
 * the state in a unit test. */
export function bookMenuButtons(a: BookMenuActions): SheetButton[] {
  return [
    { text: a.started ? 'Resume' : 'Play', handler: a.play },
    { text: shortlistLabel(a), handler: a.toggleWanted },
    { text: a.finished ? 'Mark as unfinished' : 'Mark as finished', handler: a.toggleFinished },
    ...(a.clearProgress ? [{ text: 'Clear progress', handler: a.clearProgress }] : []),
    ...(a.finished ? [{ text: 'Set finished date…', handler: a.setFinishedDate }] : []),
    { text: downloadLabel(a.downloadState), handler: a.toggleDownload },
    { text: 'Share', handler: a.share },
    { text: 'Cancel', role: 'cancel' as const },
  ];
}
