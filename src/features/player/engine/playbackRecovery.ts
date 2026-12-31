import * as q from '../queue';
import { setPendingSeek } from '../pendingSeek';
import { createPlayWatchdog, PLAY_TIMEOUT_MS } from './playWatchdog';
import { canAdvance, errorAction, isCasting } from './transitions';
import type { EngineCore } from './core';
import type { OfflineRecovery } from './offlineRecovery';
import type { TrackLoader } from './trackLoader';
import type { JellyfinItem } from '../../../lib/jellyfinTypes';
import type { PlayerState } from './types';

/**
 * Everything the player does when a track will not play: a stream that errored,
 * a stall that outlived its watchdog, a play that produced no audio at all, and
 * the one state the listener sees for it (`health`).
 *
 * Three failures look alike from the outside and need different answers:
 *
 * - **The stream faltered** while the listener wanted sound → reload, then skip
 *   (or, with nowhere to skip, discard the element and load once more).
 * - **A paused track's stream died** (iOS drops it after a long background) →
 *   there is nothing to recover yet and nothing worth saying: remember the
 *   place, mark the element spent, and make their next play a fresh load.
 * - **The element stopped answering** → `play()` returns a promise that never
 *   settles and fires no events, so only a clock can notice (`playWatchdog`).
 */
export interface PlaybackRecovery {
  /** A load error, or a stall that outlived the watchdog. */
  recover(): void;
  /** Load the current track again from scratch, keeping the listener's place. */
  hardReload(autoplay: boolean): void;
  /** An explicit play was requested. Returns true when it took the play over
   * (a spent element must be reloaded, not asked to play again). */
  playRequested(): boolean;
  /** Real audio is coming out: the element has proved itself. */
  playing(): Partial<PlayerState>;
  dispose(): void;
}

export function playbackRecovery(
  core: EngineCore,
  loader: TrackLoader,
  offline: OfflineRecovery,
  skip: () => void,
): PlaybackRecovery {
  const { deps, get, patch, progress, transition } = core;
  const { audio } = deps;
  const current = () => q.currentTrack(get().queue);
  /** Reloads already spent on the current track, and whether one of them was
   * the switch to the server transcode (tried once per track). */
  let retries = { trackId: '', attempts: 0, transcoded: false };
  /** One automatic reload per play request — the next failure is the listener's
   * to see, not something to retry behind their back forever. */
  let deadReloads = 0;

  /** Where the listener is, even once the element has been reset to 0. */
  const place = () => (audio.currentTime > 1 ? audio.currentTime : progress.get().position);
  const keepPlace = (track: JellyfinItem) => {
    const at = place();
    if (at > 1) setPendingSeek(track.Id, at);
    return at;
  };

  const hardReload = (autoplay: boolean) => {
    const track = current();
    if (!track) return;
    retries = { trackId: track.Id, attempts: 0, transcoded: false };
    const at = keepPlace(track);
    // The element goes first: one iOS has killed never answers `play()` again,
    // and only a new load revives it.
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    deps.log('hard-reload', 'reloading the track from scratch', {
      id: track.Id,
      pos: at.toFixed(1),
      autoplay: String(autoplay),
    });
    if (autoplay) patch({ intent: true });
    loader.load(track, autoplay);
  };

  const playWatch = createPlayWatchdog(
    audio,
    PLAY_TIMEOUT_MS,
    () => get().intent && !isCasting(get().status),
    () => {
      if (deadReloads > 0) return transition('paused', { health: 'failed' });
      deadReloads += 1;
      hardReload(true);
      playWatch.arm();
    },
    deps.log,
  );

  /** A server transcode is worth a try for a STREAM that keeps failing: a
   * download that fails is a different problem (offlineRecovery), and a
   * track gets the fallback once. */
  const canTranscode = (track: JellyfinItem) =>
    !!deps.transcodeSrc && !retries.transcoded && !deps.availability.downloaded(track.Id);

  /** Reload the same track, then try its transcode, then skip (or reload from
   * scratch), then give up — see `errorAction`. */
  const retryOrSkip = (s: PlayerState, track: JellyfinItem) => {
    if (retries.trackId !== track.Id)
      retries = { trackId: track.Id, attempts: 0, transcoded: false };
    const action = errorAction({
      started: s.started,
      attempts: retries.attempts,
      canSkip: canAdvance(s.queue, s.repeat),
      canTranscode: canTranscode(track),
    });
    if (action === 'retry') {
      retries.attempts += 1;
      if (audio.currentTime > 1) setPendingSeek(track.Id, audio.currentTime);
      deps.notify('Trouble playing that — retrying…');
      loader.load(track, true);
    } else if (action === 'transcode') {
      retries.attempts += 1;
      retries.transcoded = true;
      if (audio.currentTime > 1) setPendingSeek(track.Id, audio.currentTime);
      deps.log(
        'transcode-fallback',
        'direct stream keeps failing — switching to the server transcode',
        {
          id: track.Id,
        },
      );
      deps.notify('Trouble playing that — trying another stream…');
      loader.load(track, true, { transcode: true });
    } else if (action === 'hard-retry') {
      const attempts = retries.attempts + 1;
      const { transcoded } = retries;
      deps.notify('Trouble playing that — retrying…');
      hardReload(s.intent);
      retries = { trackId: track.Id, attempts, transcoded };
    } else if (action === 'skip') {
      deps.notify("Couldn't play that track — skipping.");
      skip();
    } else if (action === 'give-up') {
      deps.notify("Couldn't play that track.");
      transition('paused', { health: 'failed' });
    }
  };

  /** A stream that isn't on the device failed and nothing has told us yet
   * whether we're offline: the failure may BE the outage, so ask the server
   * once (briefly) before choosing between "skip to a download" and a retry. */
  let probing = false;
  const probeThenRecover = (track: JellyfinItem) => {
    if (probing) return;
    probing = true;
    void deps.availability.probe().then((reachable) => {
      probing = false;
      const s = get();
      if (q.currentTrack(s.queue)?.Id !== track.Id) return; // the user moved on
      if (!reachable && s.intent) offline.recover();
      else retryOrSkip(s, track);
    });
  };

  return {
    hardReload,
    dispose: playWatch.disarm,
    playing: () => {
      deadReloads = 0;
      playWatch.disarm();
      return { health: 'ok' };
    },
    playRequested: () => {
      deadReloads = 0;
      playWatch.arm();
      if (get().health !== 'failed' && !audio.error) return false;
      hardReload(true);
      return true;
    },
    recover: () => {
      const s = get();
      const track = current();
      if (!track) return;
      // Paused and spent: say nothing (a toast fired during a foreground
      // transition is never read), start nothing, and let their next play be a
      // fresh load. The player shows the retry hint meanwhile.
      if (s.started && !s.intent) {
        keepPlace(track);
        return transition('paused', { health: 'failed' });
      }
      if (s.intent && offline.unavailable(track.Id)) return offline.recover();
      if (s.intent && s.started && !deps.availability.downloaded(track.Id))
        return probeThenRecover(track);
      retryOrSkip(s, track);
    },
  };
}
