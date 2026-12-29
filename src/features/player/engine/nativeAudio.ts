import { Capacitor, registerPlugin } from '@capacitor/core';
import type { AudioLike } from './types';
import { classifyReport } from './nativeHandoff';

/**
 * The web side of the iOS native audio engine (ios/App/App/NativeAudioPlugin.swift):
 * an `AudioLike` whose sound comes from an AVPlayer in the UI process instead of
 * the WKWebView's <audio>.
 *
 * Why: while WebKit's element produced the sound, WebKit's GPU process was the
 * Now Playing client iOS woke for a lock-screen tap, and it could do nothing
 * while the web process was suspended (proven in the iPhone's unified log,
 * Dec-19 2026). With native producing the sound, native is the only client; it
 * handles the tap, advances tracks and reports to Jellyfin by itself, and this
 * mirror catches up from `getState` when the web runs again.
 *
 * The mirror keeps the last known element state so the engine's synchronous
 * reads (`paused`, `currentTime`, …) keep working; commands go to the plugin;
 * the plugin's `state` events are re-dispatched under the element's event names.
 */
export type {
  NativeAudioPlugin,
  NativeAudioState,
  NativeQueueItem,
  NativeReport,
} from './nativeAudioTypes';
import type { NativeAudioPlugin, NativeAudioState } from './nativeAudioTypes';

export const NativeAudio = registerPlugin<NativeAudioPlugin>('NativeAudio');

/** Native audio drives playback: the iOS app, with the plugin registered. */
export function nativeAudioAvailable(): boolean {
  return (
    Capacitor.isNativePlatform() &&
    Capacitor.getPlatform() === 'ios' &&
    Capacitor.isPluginAvailable('NativeAudio')
  );
}

export interface NativeAudioElement extends AudioLike {
  /** Native moved to another track on its own (auto-advance or a lock-screen
   * next/prev while the web was suspended). The queue must follow it. */
  onTrackChange(cb: (src: string, id: string | undefined) => void): void;
  /** Pull native's state (after the web was suspended) and raise the events
   * the engine missed. */
  resync(): Promise<void>;
}

const EVENTS = [
  'play',
  'pause',
  'playing',
  'waiting',
  'canplay',
  'loadedmetadata',
  'timeupdate',
  'seeking',
  'ended',
  'error',
  'loadstart',
  'emptied',
  'sleeptimer',
] as const;

export function createNativeAudioElement(
  plugin: NativeAudioPlugin = NativeAudio,
): NativeAudioElement {
  const listeners = new Map<string, Set<() => void>>();
  let state: NativeAudioState = {
    src: '',
    currentTime: 0,
    duration: 0,
    paused: true,
    ended: false,
    readyState: 0,
    rate: 1,
    volume: 1,
  };
  let pendingLoad: Promise<void> | null = null;
  let wantsPlay = false;
  /** Native already holds this src (it advanced itself): the engine's follow-up
   * load of the same track must not restart it. */
  let adopting = '';
  let trackChange: (src: string, id: string | undefined) => void = () => undefined;
  let defaultRate = 1;
  let pendingSrc = '';
  /** Loads asked for and abandoned before native answered (see nativeHandoff). */
  const superseded = new Set<string>();

  const fire = (type: string) => listeners.get(type)?.forEach((fn) => fn());
  /** Merge a native state; false when it was about a track we are leaving and
   * was dropped. `trusted` (an explicit resync pull) is never dropped. */
  const apply = (next: NativeAudioState, trusted = false): boolean => {
    if (
      !trusted &&
      classifyReport(next.src, { pendingSrc, knownSrc: state.src, superseded }) === 'stale'
    )
      return false;
    const before = state;
    // Native sends its whole state each time and omits `error` when there is
    // none — a stale error must not outlive the load that cleared it.
    state = { ...state, ...next, error: next.error };
    if (state.src === pendingSrc) superseded.clear();
    if (next.src && next.src !== before.src && next.src !== pendingSrc) {
      // Native moved on without us.
      adopting = next.src;
      trackChange(next.src, next.currentId);
    }
    return true;
  };

  const ignore = () => undefined;
  void plugin
    .addListener('state', (s) => {
      const event = s.event;
      if (!apply(s)) return;
      if (event && (EVENTS as readonly string[]).includes(event)) fire(event);
      if (event === 'trackchange') fire('play');
    })
    .catch(ignore);

  /** Setting src + play() in one tick is one native round trip; a src with no
   * play (a restored, paused track) loads paused. */
  const scheduleLoad = () => {
    if (pendingLoad) return;
    pendingLoad = Promise.resolve().then(async () => {
      pendingLoad = null;
      const src = pendingSrc;
      const autoplay = wantsPlay;
      wantsPlay = false;
      if (!src) {
        apply(await plugin.unload().catch(() => state));
        return;
      }
      if (adopting && adopting === src) {
        adopting = '';
        if (autoplay && state.paused) apply(await plugin.play().catch(() => state));
        return;
      }
      const answer = await plugin.load({ src, autoplay }).catch(() => state);
      // A newer src was asked for while this load was in flight: its answer
      // describes a track we have already left.
      if (src === pendingSrc) apply(answer);
    });
  };

  const el: NativeAudioElement = {
    get src() {
      return state.src || pendingSrc;
    },
    set src(value: string) {
      // Abandoning a load native has not answered yet: remember it so its late
      // answer (and reports about it) are not mistaken for native advancing.
      if (pendingSrc && pendingSrc !== value && pendingSrc !== state.src)
        superseded.add(pendingSrc);
      pendingSrc = value;
      if (value !== state.src) {
        // Like HTMLMediaElement: a new src starts from nothing — the old
        // track's playhead must not be read as the new track's position.
        state = {
          ...state,
          currentTime: 0,
          duration: 0,
          readyState: 0,
          ended: false,
          error: undefined,
        };
      }
      scheduleLoad();
    },
    get currentTime() {
      return state.currentTime;
    },
    set currentTime(seconds: number) {
      // The engine zeroes the position right after setting a new src; a track
      // native is already playing (adopted) keeps its place instead.
      if (adopting && adopting === pendingSrc && seconds === 0) return;
      state = { ...state, currentTime: seconds };
      // Zeroing ahead of a load needs no native seek: the new track starts at 0,
      // and seeking the track being left only stirs up stale reports about it.
      if (seconds === 0 && pendingSrc !== state.src) return;
      void plugin.seek({ seconds }).catch(ignore);
    },
    get duration() {
      return state.duration > 0 ? state.duration : Number.NaN;
    },
    get paused() {
      return state.paused;
    },
    get ended() {
      return state.ended;
    },
    get volume() {
      return state.volume;
    },
    set volume(v: number) {
      state = { ...state, volume: v };
      void plugin.setVolume({ volume: v }).catch(ignore);
    },
    get playbackRate() {
      return state.rate;
    },
    set playbackRate(r: number) {
      state = { ...state, rate: r };
      void plugin.setRate({ rate: r }).catch(ignore);
    },
    get defaultPlaybackRate() {
      return defaultRate;
    },
    set defaultPlaybackRate(r: number) {
      defaultRate = r;
      void plugin.setRate({ rate: r }).catch(ignore);
    },
    get readyState() {
      return state.readyState;
    },
    get error() {
      return state.error !== undefined ? { code: state.error } : null;
    },
    async play() {
      if (pendingLoad) {
        wantsPlay = true;
        await pendingLoad;
        return;
      }
      if (adopting && adopting === state.src) {
        adopting = '';
        if (!state.paused) return;
      }
      state = { ...state, paused: false, ended: false };
      apply(await plugin.play());
    },
    pause() {
      wantsPlay = false;
      if (state.paused && !pendingLoad) return;
      state = { ...state, paused: true };
      void plugin.pause().catch(ignore);
    },
    load() {
      // Explicit load() after removeAttribute('src') unloads; otherwise reload.
      scheduleLoad();
    },
    removeAttribute(name: string) {
      if (name === 'src') {
        pendingSrc = '';
        state = { ...state, src: '' };
        adopting = '';
      }
    },
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)?.add(listener);
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener);
    },
    onTrackChange(cb) {
      trackChange = cb;
    },
    // Native keeps the deadline: at 2 a.m. this web view is suspended and no JS
    // timer fires, but AVPlayer's volume can still be faded and paused there.
    sleepDeadline(endsAt, fadeSeconds) {
      void plugin.setSleepTimer({ endsAt, fadeSeconds }).catch(ignore);
    },
    async resync() {
      const before = state;
      let next: NativeAudioState;
      try {
        next = await plugin.getState();
      } catch {
        return;
      }
      apply(next, true);
      if (before.paused && !state.paused) fire('play');
      if (!before.paused && state.paused) fire(state.ended ? 'ended' : 'pause');
      if (state.readyState > 0 && before.readyState === 0) fire('loadedmetadata');
      fire('timeupdate');
    },
  };
  return el;
}
