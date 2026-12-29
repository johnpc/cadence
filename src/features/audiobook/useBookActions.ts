import { useLikeToggle } from '../library/useLikeToggle';
import { useDownloadCollection } from '../downloads/useDownloadCollection';
import { usePlayer } from '../player/usePlayer';
import { useToast } from '../toast/useToast';
import { shareItem, shareOrigin } from '../share/shareLink';
import { bookProgress } from './bookProgress';
import type { Book } from './groupBooks';
import { playBook } from './playBook';
import { resumePartIndex } from './resumePartIndex';
import { useClearProgress } from './useClearProgress';
import { useFinishedToggle } from './useFinishedToggle';
import type { BookMenuActions } from './bookMenuButtons';
import { useBookShelfEnabled, useShelfToggle } from '../bookshelf/useBookShelf';

/** Everything a book row can do or show, in one place: the Want to read flag
 * (the book's favorite, offline-safe — or, with a bookshelf, whether the book is
 * on it), finished, the whole-book download with
 * its live fraction, play/resume and share. The row renders state from it and
 * hands the actions to its "…" menu. `resumable` says the server lists the book
 * as in progress, which the (separately cached) library may not know yet;
 * `onSetFinishedDate` is the row's own overlay opener — the hook cannot render
 * the date prompt itself. */
export function useBookActions(
  book: Book,
  resumable = false,
  onSetFinishedDate: () => void = () => undefined,
): BookMenuActions & { downloadFraction: number } {
  const player = usePlayer();
  const toast = useToast();
  const like = useLikeToggle(book.book);
  // With a bookshelf the shortlist IS the shelf: one control, one meaning.
  const shelf = useBookShelfEnabled();
  const shelved = useShelfToggle(book);
  const finished = useFinishedToggle(book);
  const clearProgress = useClearProgress(book);
  const dl = useDownloadCollection(book.parts);
  const progress = bookProgress(book);
  const started = progress.started && !progress.completed;
  return {
    play: () => playBook(player, book, started ? resumePartIndex(book) : 0),
    started,
    toggleWanted: shelf ? shelved.toggle : like.toggle,
    wanted: shelf ? shelved.shelved : like.liked,
    shelf,
    toggleFinished: finished.toggle,
    finished: finished.finished,
    clearProgress: started || resumable ? () => void clearProgress() : null,
    setFinishedDate: onSetFinishedDate,
    toggleDownload: () => void (dl.state === 'downloaded' ? dl.removeAll() : dl.downloadAll()),
    downloadState: dl.state,
    downloadFraction: dl.progress.fraction,
    share: () =>
      void shareItem(book.book, shareOrigin()).then((r) => {
        // 'failed' is usually a dismissed share sheet — stay silent there.
        if (r === 'shared') toast('Shared');
        else if (r === 'copied') toast('Link copied');
      }),
  };
}
