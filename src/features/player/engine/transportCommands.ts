import * as q from '../queue';
import { prevAction } from '../prevAction';
import { mediaKind } from '../mediaKind';
import { clampRate, clampVolume } from '../playbackPrefs';
import { isCasting, isPlayingState } from './transitions';
import type { SleepTimer } from '../types';
import { createSleepScheduler } from './sleepScheduler';
import { extendTimer, restoreTimer, SLEEP_OFF, sleepDue } from './sleepTimer';
import type { EngineCore } from './core';
import type { OfflineRecovery } from './offlineRecovery';
import type { PlayerCommands } from './types';

type TransportCommands = Omit<
  PlayerCommands,
  | 'playQueue'
  | 'playShuffled'
  | 'playNext'
  | 'addToQueue'
  | 'next'
  | 'jumpTo'
  | 'removeFromQueue'
  | 'moveInQueue'
  | 'clearQueue'
  | 'toggleShuffle'
  | 'cycleRepeat'
>;

/** Transport, sleep and level commands. While casting, play/pause/seek drive
 * the receiver instead of the silent local element; play/pause are DIRECTIONAL
 * there too, so a lock-screen "play" can never pause the TV. */
export function transportCommands(
  core: EngineCore,
  offline?: OfflineRecovery,
): TransportCommands & { dispose(): void; sleepFired(): void } {
  const { deps, get, patch, setQueue } = core;
  const { audio, cast, log } = deps;
  const ignore = () => undefined;
  let premute = 1;

  /** The sleep timer ran out: silence, then clear it and put the level back so
   * the next play is at the listener's volume. A deliberate pause, so an OS
   * interruption-resume nudge will not wake it. */
  const sleepFired = () => {
    const was = get().sleep;
    const wasPlaying = !audio.paused;
    if (was.kind === 'off' && !wasPlaying) return;
    log('sleep', 'sleep timer paused playback', { kind: was.kind, wasPlaying: String(wasPlaying) });
    // Clear the state first: the pause below raises a 'pause' event, and a pause
    // at a due deadline is itself read as the timer going off. Pause BEFORE the
    // scheduler clears (clearing restores the level — silence first, then level).
    patch({ sleep: SLEEP_OFF });
    deps.persist.sleep(SLEEP_OFF);
    c.pause();
    sleep.clear();
    sleep.restoreVolume();
    // Only something that was playing is worth announcing: a timer restored on
    // a paused relaunch just goes away.
    if (was.kind !== 'off' && wasPlaying) deps.notify('Sleep timer paused playback');
  };
  const sleep = createSleepScheduler(audio, () => get().volume, sleepFired);

  const c: TransportCommands = {
    stop: () => {
      if (cast.connected()) void cast.stop().catch(ignore);
      patch({ intent: false });
      c.armSleep(SLEEP_OFF);
      setQueue(q.EMPTY_QUEUE);
    },
    toggle: () => {
      if (!get().queue.tracks.length) return;
      deps.haptic();
      const playing = isPlayingState(get());
      log('toggle', 'user toggle', { wasPlaying: String(playing), paused: String(audio.paused) });
      if (playing) c.pause();
      else c.play();
    },
    play: () => {
      const s = get();
      if (!s.queue.tracks.length) return;
      patch({ intent: true });
      if (isCasting(s.status)) {
        if (s.status === 'casting-paused') void cast.toggle().catch(ignore);
        return;
      }
      // Offline and not downloaded: playing it can't work — go to what can.
      const current = q.currentTrack(s.queue);
      if (current && offline?.unavailable(current.Id)) {
        offline.recover();
        return;
      }
      // A spent element answers play() with silence, so the engine may turn
      // this tap into a fresh load; either way it starts the watchdog that
      // catches "I pressed play and nothing happened".
      if (core.playRequested()) return;
      void audio.play().catch((e: unknown) => {
        log('play-rejected', 'explicit play() rejected', {
          reason: e instanceof Error ? e.name : 'unknown',
        });
      });
    },
    pause: () => {
      const s = get();
      patch({ intent: false });
      if (!isCasting(s.status)) audio.pause();
      else if (s.status === 'casting') void cast.toggle().catch(ignore);
    },
    // After an OS interruption iOS can leave the element "not paused" yet silent,
    // so play() unconditionally — never guard on `audio.paused`.
    resume: () => {
      const s = get();
      if (!s.queue.tracks.length || isCasting(s.status)) return;
      // The sleep timer went off while the web was frozen (the native engine
      // paused for it): this nudge must not undo that — finish the timer instead.
      if (sleepDue(s.sleep, Date.now())) return sleepFired();
      if (core.playRequested()) return;
      void audio.play().catch(ignore);
    },
    // Smart previous: restart when a few seconds in, else the prior track. While
    // casting the local element sits at 0, so it always goes back (like the TV).
    prev: () => {
      const s = get();
      if (!isCasting(s.status) && prevAction(audio.currentTime) === 'restart') c.seek(0);
      else setQueue(q.prev(s.queue, s.repeat === 'all'));
    },
    seek: (seconds) => {
      if (isCasting(get().status)) void cast.seek(seconds).catch(ignore);
      else audio.currentTime = seconds;
    },
    seekBy: (delta) => {
      const max = Number.isFinite(audio.duration) ? audio.duration : audio.currentTime + delta;
      audio.currentTime = Math.max(0, Math.min(audio.currentTime + delta, max));
    },
    armSleep: (timer: SleepTimer) => {
      const next = restoreTimer(timer, Date.now());
      patch({ sleep: next });
      deps.persist.sleep(next);
      sleep.arm(next);
    },
    extendSleep: (minutes) => c.armSleep(extendTimer(get().sleep, minutes, Date.now())),
    setVolume: (volume) => {
      const v = clampVolume(volume);
      patch({ volume: v });
      audio.volume = v;
      deps.persist.volume(v);
    },
    nudgeVolume: (delta) => c.setVolume(get().volume + delta),
    toggleMute: () => {
      const v = get().volume;
      if (v !== 0) premute = v;
      c.setVolume(v === 0 ? premute || 1 : 0);
    },
    setRate: (rate) => c.setRateFor(mediaKind(q.currentTrack(get().queue)), rate),
    setRateFor: (kind, rate) => {
      const r = clampRate(rate);
      const rates = { ...get().rates, [kind]: r };
      const playingKind = mediaKind(q.currentTrack(get().queue));
      patch(kind === playingKind ? { rates, rate: r } : { rates });
      if (kind === playingKind) {
        audio.defaultPlaybackRate = r;
        audio.playbackRate = r;
      }
      deps.persist.rates(rates);
    },
  };
  // A timer saved by the last run (still ahead) starts counting at once.
  if (get().sleep.kind !== 'off') sleep.arm(get().sleep);
  return { ...c, sleepFired, dispose: () => sleep.clear() };
}
