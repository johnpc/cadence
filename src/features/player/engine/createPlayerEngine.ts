import { createStore } from '../../../lib/store';
import * as q from '../queue';
import { mediaKind } from '../mediaKind';
import { createPatch, type EngineCore } from './core';
import { createTrackLoader } from './trackLoader';
import { createStallWatchdog } from './stallWatchdog';
import { playbackRecovery } from './playbackRecovery';
import { bindElementEvents } from './elementEvents';
import { queueCommands } from './queueCommands';
import { transportCommands } from './transportCommands';
import { offlineRecovery } from './offlineRecovery';
import { endedAction, isCasting, nextStatus, type ElementEvent } from './transitions';
import { restoreTimer, sleepDue } from './sleepTimer';
import type { JellyfinItem } from '../../../lib/jellyfinTypes';
import type {
  EngineDeps,
  PlayerEngine,
  PlayerProgress,
  PlayerState,
  TransportStatus,
} from './types';

/**
 * The player: one long-lived audio element, the queue, the modes and the
 * transport, as a plain object that owns ONE state store. Every behaviour is a
 * command or an element event; every decision is a pure function in
 * transitions.ts. React (PlayerProvider) and the OS integrations only subscribe.
 *
 * The invariant this file maintains: the element holds the queue's current
 * track (or nothing) — `sync` after every queue change is the only loader call
 * besides an error reload.
 */
export function createPlayerEngine(deps: EngineDeps): PlayerEngine {
  const { audio } = deps;
  const restored = q.currentTrack(deps.initial.queue);
  const state = createStore<PlayerState>({
    ...deps.initial,
    rate: deps.initial.rates[mediaKind(restored)],
    status: restored ? 'paused' : 'idle',
    intent: false,
    started: false,
    health: 'ok',
    sleep: restoreTimer(deps.initial.sleep, Date.now()),
  });
  const progress = createStore<PlayerProgress>({ position: 0, duration: 0, phase: 'pending' });
  const get = state.get;
  const patch = createPatch(state);
  const current = () => q.currentTrack(get().queue);

  const loader = createTrackLoader(
    deps,
    () => {
      const { volume, rates } = get();
      audio.volume = volume;
      // The new track's kind picks the speed (books and music each keep theirs).
      // defaultPlaybackRate survives the load algorithm; playbackRate does not.
      const rate = rates[mediaKind(current())];
      patch({ rate });
      audio.defaultPlaybackRate = rate;
      audio.playbackRate = rate;
    },
    () => get().intent,
    () => progress.set({ ...progress.get(), phase: 'known' }),
  );
  /** The queue restored at launch loads paused (like Spotify; autoplay is
   * blocked anyway). Consumed by the first real load. */
  let restoring = !!restored;
  let castTarget: JellyfinItem | null = null;
  let userId = deps.session.userId();

  const stall = createStallWatchdog(
    audio,
    deps.stallTimeoutMs,
    () => get().intent,
    () => rec.recover(),
    deps.log,
  );
  const transition = (status: TransportStatus, change: Partial<PlayerState> = {}) => {
    if (status === 'buffering' && get().status !== 'buffering') stall.arm();
    if (status !== 'buffering') stall.disarm();
    patch({ ...change, status });
  };

  const onElement = (event: ElementEvent, change: Partial<PlayerState> = {}) => {
    transition(
      nextStatus(get().status, event, { paused: audio.paused, hasTrack: !!current() }),
      change,
    );
    // A pause that arrives at (or after) the sleep deadline IS the sleep timer:
    // the element kept the deadline itself while the web slept. Finish it.
    if (event === 'pause' && sleepDue(get().sleep, Date.now())) transport.sleepFired();
  };

  const unload = () => {
    loader.forget();
    castTarget = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    progress.set({ position: 0, duration: 0, phase: 'pending' });
    transition('idle', { intent: false });
  };

  const sync = () => {
    const s = get();
    const track = q.currentTrack(s.queue);
    if (!track) {
      if (loader.loaded() || s.status !== 'idle') unload();
    } else if (isCasting(s.status)) {
      if (castTarget === track) return;
      castTarget = track;
      void deps.cast.load(track).catch(() => undefined);
    } else if (loader.loaded() !== track && deps.session.userId()) {
      // (No session yet = launch: the queue rehydrates instantly but the token
      // arrives asynchronously; a URL built now would carry empty credentials.
      // The session subscription re-runs sync the moment it lands.)
      const autoplay = !restoring;
      restoring = false;
      progress.set({ position: 0, duration: 0, phase: 'pending' });
      // Starting a track IS the user asking for sound (until they pause).
      if (autoplay) patch({ intent: true });
      loader.load(track, autoplay);
    }
  };

  const core: EngineCore = {
    deps,
    state,
    progress,
    get,
    patch,
    transition,
    setQueue: (queue) => {
      if (queue === get().queue) return;
      patch({ queue });
      deps.persist.queue(queue);
      sync();
    },
    setModes: (change) => {
      patch(change);
      const { shuffle, repeat } = get();
      deps.persist.modes({ shuffle, repeat });
    },
    hardReload: (autoplay) => rec.hardReload(autoplay),
    playRequested: () => rec.playRequested(),
  };
  const queueCmds = queueCommands(core);
  const offline = offlineRecovery(core, queueCmds.jumpTo);
  // Declared after the core it reads, used only from callbacks that run later
  // (the element's events, a watchdog, a command) — same as the stall watchdog.
  const rec = playbackRecovery(core, loader, offline, queueCmds.next);
  const transport = transportCommands(core, offline);

  const onEnded = () => {
    const s = get();
    const action = endedAction(s);
    if (action === 'sleep') {
      transport.sleepFired();
    } else if (action === 'replay') {
      audio.currentTime = 0;
      void audio.play().catch(() => undefined);
    } else if (action === 'end') {
      deps.notify("You've reached the end of the queue.");
    } else {
      core.setQueue(q.next(s.queue, s.repeat === 'all'));
    }
  };

  const onSession = () => {
    const prev = userId;
    userId = deps.session.userId();
    // Signed out (or the token was confirmed dead): the previous user's playback
    // must not keep going — or resume for whoever signs in next.
    if (prev && !userId) transport.stop();
    else if (!prev && userId) sync();
  };

  const onCast = () => {
    const connected = deps.cast.connected();
    const casting = isCasting(get().status);
    const tv: TransportStatus = deps.cast.playing() ? 'casting' : 'casting-paused';
    if (connected && !casting) {
      // castTrack() connects AND loads the current track — don't load it twice.
      castTarget = current();
      loader.forget();
      transition(tv);
      audio.pause();
    } else if (connected) {
      if (get().status !== tv) transition(tv);
    } else if (!connected && casting) {
      // Cast ended: hand playback back to the phone rather than leave silence.
      castTarget = null;
      restoring = false;
      transition(current() ? 'paused' : 'idle');
      sync();
    }
  };

  return {
    state,
    progress,
    position: () => audio.currentTime,
    ...queueCmds,
    ...transport,
    start() {
      deps.attach();
      const unbind = bindElementEvents(
        audio,
        {
          transport: (event) => onElement(event),
          audible: () => {
            deps.onAudible();
            // Real audio is the only thing that clears a failed element.
            onElement('play', { intent: true, started: true, ...rec.playing() });
          },
          position: (position) => {
            progress.set({ ...progress.get(), position });
            stall.progressed(position);
          },
          seek: (position) => progress.set({ ...progress.get(), position }),
          duration: (duration) => progress.set({ ...progress.get(), duration }),
          ended: onEnded,
          error: rec.recover,
          sleepFired: () => transport.sleepFired(),
        },
        deps.log,
      );
      const offSession = deps.session.subscribe(onSession);
      const offCast = deps.cast.subscribe(onCast);
      userId = deps.session.userId();
      sync();
      return () => {
        unbind();
        offSession();
        offCast();
        stall.disarm();
        rec.dispose();
        transport.dispose();
      };
    },
  };
}
