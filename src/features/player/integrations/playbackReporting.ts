import { watch } from '../../../lib/store';
import { currentTrack } from '../queue';
import { isAudiobook } from '../../audiobook/isAudiobook';
import {
  beaconPlaybackPosition,
  reportPlaybackProgress,
  reportPlaybackStart,
  reportPlaybackStopped,
  savePlaybackPosition,
} from '../../../lib/jellyfinPlayback';
import { addFavorite, removeFavorite } from '../../../lib/jellyfinFavorites';
import { favoriteWrittenFor, forgetFavoriteWritten } from '../../../lib/favoriteGuard';
import {
  forgetProgressCleared,
  isProgressCleared,
  settleProgressCleared,
} from '../../../lib/progressGuard';
import type { PlayerEngine, PlayerState } from '../engine/types';

export const REPORT_INTERVAL_MS = 10_000;

/** The Jellyfin play-report calls (injectable for tests). The reports resolve
 * true when the server took them, false when it did not; they never reject. */
export interface ReportApi {
  start(id: string): Promise<boolean>;
  /** `paused`: sound is not advancing right now (paused, stalled, casting). */
  progress(id: string, seconds: number, paused: boolean): Promise<boolean>;
  stopped(id: string, seconds: number): Promise<boolean>;
  save(id: string, seconds: number): Promise<boolean>;
  beacon(id: string, seconds: number): boolean;
  /** Keep a Start the server did not take, to record once it is back. */
  queuePlay(id: string, audiobook: boolean): void;
  /** Keep an audiobook position the server did not take. */
  notePosition(id: string, seconds: number): void;
  /** Write the item's favorite again if one was set since this session's Start
   * (Jellyfin 12.4 reverts it on every report — see favoriteGuard). */
  reassertFavorite(id: string): Promise<void>;
}

/** The real re-assert (exported for its own test). */
export async function jellyfinReassert(id: string): Promise<void> {
  const liked = favoriteWrittenFor(id);
  if (liked === undefined) return;
  await (liked ? addFavorite(id) : removeFavorite(id));
}

const jellyfinReports: ReportApi = {
  start: reportPlaybackStart,
  progress: reportPlaybackProgress,
  stopped: reportPlaybackStopped,
  save: savePlaybackPosition,
  beacon: beaconPlaybackPosition,
  // Only ever needed offline — the outbox stays out of the entry bundle.
  queuePlay: (id, audiobook) =>
    void import('../playOutbox').then((m) => m.queuePlay(id, audiobook)),
  notePosition: (id, seconds) =>
    void import('../playOutbox').then((m) => m.notePosition(id, seconds)),
  reassertFavorite: jellyfinReassert,
};

/** The id of the track whose LOCAL audio is running, if any. A cast does not
 * count: the local position is 0 then, and a Stopped-at-0 would reset an
 * audiobook's saved place on the server. */
const audibleId = (s: PlayerState): string | null =>
  s.status === 'playing' || s.status === 'buffering' ? (currentTrack(s.queue)?.Id ?? null) : null;

/**
 * Report playback to Jellyfin so tracks count as played (play counts, Recently
 * Played, On repeat). Start fires the moment a track ACTUALLY plays — a track
 * restored paused at launch reports nothing, because Jellyfin resets the saved
 * resume position on any Progress/Stopped report. Then Progress every 10 s — with
 * `IsPaused` telling the server whether sound is actually advancing — and
 * Stopped when the current track changes or the player detaches.
 *
 * A track left paused keeps its session (resuming is not a new play), but every
 * report says so: without the flag Jellyfin showed the session "playing" for as
 * long as the tab lived, and Jellystat booked a day of listening against a
 * 3-minute song. A position that has not moved since the last report is
 * reported paused too — a stalled stream is not listening either.
 *
 * Audiobooks also write their position to UserData — strictly AFTER the report
 * it accompanies (the report zeroes it) — and beacon it on pagehide, so closing
 * the app keeps the place. `onReported` fires once Start has landed: the moment
 * play-derived Home shelves are actually new.
 *
 * Every report also re-asserts a favorite written for the track since Start —
 * Jellyfin 12.4 writes its Start-time snapshot of the item's user data back on
 * each report, which would un-like the song the user just hearted while it
 * played (favoriteGuard). After Stopped the last write wins, so the guard entry
 * is dropped.
 *
 * A book whose progress the user just cleared is not saved again, and is cleared
 * once more after the session's last write (progressGuard).
 *
 * A Start the server did not take (offline) goes to the play outbox, and so does
 * a book position that did not land; playOutboxSync records them once the
 * server answers again.
 */
export function attachPlaybackReporting(
  engine: Pick<PlayerEngine, 'state' | 'position'>,
  onReported: () => void,
  api: ReportApi = jellyfinReports,
): () => void {
  let session: { id: string; audiobook: boolean; timer: ReturnType<typeof setInterval> } | null =
    null;
  const onHide = () => {
    const pos = engine.position();
    if (session?.audiobook && pos > 0) api.beacon(session.id, pos);
  };

  /** Resolves false when the position should have been saved but was not. */
  const save = async (id: string, pos: number): Promise<boolean> =>
    isProgressCleared(id) ? true : api.save(id, pos);
  /** After a book's position write: keep what did not land. */
  const keepPosition = (id: string, pos: number) => (saved: boolean) => {
    if (!saved) api.notePosition(id, pos);
  };

  const finish = () => {
    if (!session) return;
    const { id, audiobook, timer } = session;
    session = null;
    clearInterval(timer);
    window.removeEventListener('pagehide', onHide);
    const pos = engine.position();
    const stopped = Promise.resolve(api.stopped(id, pos));
    const lastWrite =
      audiobook && pos > 0
        ? stopped.then((ok) => (ok ? save(id, pos) : false)).then(keepPosition(id, pos))
        : stopped;
    void lastWrite.catch(() => undefined).then(() => settleProgressCleared(id));
    void stopped.then(
      () => api.reassertFavorite(id).finally(() => forgetFavoriteWritten(id)),
      () => forgetFavoriteWritten(id),
    );
  };

  const begin = (id: string) => {
    // Whatever was written before this Start is in Jellyfin's snapshot already.
    forgetFavoriteWritten(id);
    forgetProgressCleared(id);
    const audiobook = isAudiobook(currentTrack(engine.state.get().queue));
    let lastReported = -1;
    const timer = setInterval(() => {
      const pos = engine.position();
      if (pos <= 0) return;
      const paused = engine.state.get().status !== 'playing' || pos === lastReported;
      lastReported = pos;
      const progress = Promise.resolve(api.progress(id, pos, paused));
      if (audiobook)
        void progress
          .then((ok) => (ok ? save(id, pos) : false))
          .then(keepPosition(id, pos), () => undefined);
      void progress.then(
        () => api.reassertFavorite(id),
        () => undefined,
      );
    }, REPORT_INTERVAL_MS);
    session = { id, audiobook, timer };
    window.addEventListener('pagehide', onHide);
    const started = Promise.resolve(api.start(id));
    void started.then(
      (ok) => (ok ? onReported() : api.queuePlay(id, audiobook)),
      () => api.queuePlay(id, audiobook),
    );
    void started.then(
      () => api.reassertFavorite(id),
      () => undefined,
    );
  };

  const off = watch(
    engine.state,
    (s) => ({ currentId: currentTrack(s.queue)?.Id ?? null, audible: audibleId(s) }),
    ({ currentId, audible }) => {
      if (session && session.id !== currentId) finish();
      if (audible && !session) begin(audible);
    },
    {
      immediate: true,
      equals: (a, b) => a.currentId === b.currentId && a.audible === b.audible,
    },
  );
  return () => {
    off();
    finish();
  };
}
