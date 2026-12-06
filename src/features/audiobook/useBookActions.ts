import { useLikeToggle } from '../library/useLikeToggle';
import { useDownloadCollection } from '../downloads/useDownloadCollection';
import { usePlayer } from '../player/usePlayer';
import { useToast } from '../toast/useToast';
import { shareItem, shareOrigin } from '../share/shareLink';
import { bookProgress } from './bookProgress';
import type { Book } from './groupBooks';
import { playBook } from './playBook';
import { resumePartIndex } from './resumePartIndex';
import { useFinishedToggle } from './useFinishedToggle';
import type { BookMenuActions } from './bookMenuButtons';

/** Everything a book row can do or show, in one place: the Want to read flag
 * (the book's favorite, offline-safe), finished, the whole-book download with
 * its live fraction, play/resume and share. The row renders state from it and
 * hands the actions to its "…" menu. */
export function useBookActions(book: Book): BookMenuActions & { downloadFraction: number } {
  const player = usePlayer();
  const toast = useToast();
  const like = useLikeToggle(book.book);
  const finished = useFinishedToggle(book);
  const dl = useDownloadCollection(book.parts);
  const progress = bookProgress(book);
  const started = progress.started && !progress.completed;
  return {
    play: () => playBook(player, book, started ? resumePartIndex(book) : 0),
    started,
    toggleWanted: like.toggle,
    wanted: like.liked,
    toggleFinished: finished.toggle,
    finished: finished.finished,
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
