import { log } from '../../lib/diagnostics/diagnosticsStore';
import { getFavoriteSongs, getItem } from '../../lib/jellyfinItems';
import { getSession, onSessionChange } from '../../lib/sessionStore';
import { setPlayContext } from '../player/playContext';
import { playLinkBook } from './parseDeepLink';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

/**
 * The `cadence://play` test hook's work, in its own chunk (it is never used by
 * a person): start the liked songs, or — `?book=<id>` — one audiobook as its own
 * queue. At a cold start the session lands after the launch URL, so it waits for
 * a token before fetching. `alive` lets an unmounted hook cancel.
 */
export function startFromPlayLink(
  url: string,
  playQueue: (tracks: JellyfinItem[], index: number) => void,
  alive: () => boolean,
): void {
  const book = playLinkBook(url);
  log('deep-link', book ? 'play audiobook' : 'play liked songs', book ? { book } : {});
  const start = () =>
    void (book ? getItem(book).then((item) => [item]) : getFavoriteSongs(50))
      .then((tracks) => {
        if (!alive() || !tracks.length) return;
        if (book) {
          setPlayContext({ kind: 'audiobook', label: tracks[0].Name, path: '/audiobooks', tracks });
        }
        playQueue(tracks, 0);
      })
      .catch(() => undefined);
  if (getSession()?.token) return start();
  const off = onSessionChange(() => {
    if (!getSession()?.token) return;
    off();
    if (alive()) start();
  });
}
